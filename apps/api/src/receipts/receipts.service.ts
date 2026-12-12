import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { averageCost, receiptTotal } from './receipt-costs.js';
import { ListReceiptsQueryDto, ReceiptLineDto, SaveReceiptDto } from './receipts.dto.js';

const DEFAULT_PAGE_SIZE = 50;

/** Posting a big receipt runs two queries per line; the default 5 s can be too short. */
const POST_TIMEOUT_MS = 60 * 1000;

const WITH_SUPPLIER_NAME = { supplier: { select: { name: true } } } satisfies Prisma.ReceiptInclude;

/** What we load together with a receipt when returning the whole document. */
const WITH_DETAILS = {
  ...WITH_SUPPLIER_NAME,
  items: { include: { product: true }, orderBy: { id: 'asc' } },
} satisfies Prisma.ReceiptInclude;

/** A receipt that is posted right away, e.g. from the product card. */
export interface QuickReceipt {
  supplierId?: number;
  note?: string;
  items: { productId: number; quantity: number; unitCost?: number }[];
}

@Injectable()
export class ReceiptsService {
  constructor(private readonly prisma: PrismaService) {}

  /** One page of receipts, newest first, with the number of lines in each. */
  async list(query: ListReceiptsQueryDto = {}) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
    const where: Prisma.ReceiptWhereInput = {};
    if (query.status) {
      where.status = query.status;
    }

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.receipt.findMany({
        where,
        include: { ...WITH_SUPPLIER_NAME, _count: { select: { items: true } } },
        orderBy: { id: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.receipt.count({ where }),
    ]);

    const items = rows.map(({ _count, ...receipt }) => ({ ...receipt, itemCount: _count.items }));
    return { items, total, page, pageSize };
  }

  async get(id: number) {
    const receipt = await this.prisma.receipt.findUnique({ where: { id }, include: WITH_DETAILS });
    if (!receipt) {
      throw new NotFoundException(`Receipt ${id} not found`);
    }
    return receipt;
  }

  /** Recognition needs a supplier that exists and is not archived. */
  async assertActiveSupplier(supplierId: number) {
    const supplier = await this.prisma.supplier.findUnique({ where: { id: supplierId } });
    if (!supplier || !supplier.isActive) {
      throw new BadRequestException('Виберіть постачальника');
    }
  }

  /** Saves a new draft. Stock is not touched until the receipt is posted. */
  async create(dto: SaveReceiptDto) {
    await this.checkReferences(dto);
    this.checkItemMatches(dto);
    return this.prisma.$transaction(async (tx) => {
      const receipt = await tx.receipt.create({
        data: {
          supplierId: dto.supplierId ?? null,
          invoiceNumber: dto.invoiceNumber ?? null,
          note: dto.note ?? null,
          total: receiptTotal(dto.items),
          items: { create: dto.items.map(toItemData) },
        },
        include: WITH_DETAILS,
      });
      await this.saveItemMatches(tx, dto);
      return receipt;
    });
  }

  /** Replaces a draft: header and all lines. A posted receipt cannot be changed. */
  async update(id: number, dto: SaveReceiptDto) {
    await this.checkReferences(dto);
    this.checkItemMatches(dto);
    return this.prisma.$transaction(async (tx) => {
      // The status condition makes the check and the change one atomic step.
      const changed = await tx.receipt.updateMany({
        where: { id, status: 'DRAFT' },
        data: {
          supplierId: dto.supplierId ?? null,
          invoiceNumber: dto.invoiceNumber ?? null,
          note: dto.note ?? null,
          total: receiptTotal(dto.items),
        },
      });
      if (changed.count === 0) {
        await this.failNotDraft(tx, id);
      }
      await tx.receiptItem.deleteMany({ where: { receiptId: id } });
      await tx.receiptItem.createMany({
        data: dto.items.map((item) => ({ ...toItemData(item), receiptId: id })),
      });
      await this.saveItemMatches(tx, dto);
      return tx.receipt.findUniqueOrThrow({ where: { id }, include: WITH_DETAILS });
    });
  }

  /** Deletes a draft. Posted receipts stay forever: they explain the stock. */
  async remove(id: number) {
    const deleted = await this.prisma.receipt.deleteMany({ where: { id, status: 'DRAFT' } });
    if (deleted.count === 0) {
      await this.failNotDraft(this.prisma, id);
    }
    return { deleted: true };
  }

  /** Posts a draft: stock, purchase prices and RECEIPT movements change in one transaction. */
  async post(id: number) {
    await this.prisma.$transaction((tx) => this.postWithin(tx, id), { timeout: POST_TIMEOUT_MS });
    return this.get(id);
  }

  /** Creates and posts a receipt in one step. A line without a cost uses the current purchase price. */
  quickReceive(input: QuickReceipt) {
    return this.prisma.$transaction(async (tx) => {
      const productIds = input.items.map((item) => item.productId);
      const products = await tx.product.findMany({ where: { id: { in: productIds } } });
      const productsById = new Map(products.map((product) => [product.id, product]));

      const lines = input.items.map((item) => {
        const product = productsById.get(item.productId);
        if (!product) {
          throw new NotFoundException(`Product ${item.productId} not found`);
        }
        return {
          productId: item.productId,
          quantity: item.quantity,
          unitCost: item.unitCost ?? product.purchasePrice,
        };
      });

      const receipt = await tx.receipt.create({
        data: { supplierId: input.supplierId, note: input.note, items: { create: lines } },
      });
      await this.postWithin(tx, receipt.id);
      return { received: lines.length, receiptId: receipt.id };
    });
  }

  private async postWithin(tx: Prisma.TransactionClient, id: number) {
    const receipt = await tx.receipt.findUnique({ where: { id }, include: { items: { orderBy: { id: 'asc' } } } });
    if (!receipt) {
      throw new NotFoundException(`Receipt ${id} not found`);
    }
    if (receipt.items.length === 0) {
      throw new BadRequestException('Receipt has no items');
    }

    // Only a draft can be posted; the condition also stops two people posting it at once.
    const claimed = await tx.receipt.updateMany({
      where: { id, status: 'DRAFT' },
      data: { status: 'POSTED', postedAt: new Date(), total: receiptTotal(receipt.items) },
    });
    if (claimed.count === 0) {
      throw new BadRequestException('Receipt is already posted');
    }

    for (const item of receipt.items) {
      const product = await tx.product.findUnique({ where: { id: item.productId } });
      if (!product) {
        throw new NotFoundException(`Product ${item.productId} not found`);
      }

      // The average uses the stock we just read. A sale in the same instant can make it
      // a kopeck off, but the stock itself is safe: increment is atomic.
      const productData: Prisma.ProductUpdateInput = {
        stock: { increment: item.quantity },
        purchasePrice: averageCost(product.stock, product.purchasePrice, item.quantity, item.unitCost),
      };
      if (item.retailPrice !== null) {
        productData.retailPrice = item.retailPrice;
      }
      await tx.product.update({ where: { id: item.productId }, data: productData });

      await tx.stockMovement.create({
        data: {
          productId: item.productId,
          type: 'RECEIPT',
          quantity: item.quantity,
          unitCost: item.unitCost,
          supplierId: receipt.supplierId,
          receiptId: receipt.id,
          note: receipt.note,
        },
      });
    }
  }

  /** 404 when a product or the supplier of the draft does not exist (instead of a raw FK error). */
  private async checkReferences(dto: SaveReceiptDto) {
    if (dto.supplierId) {
      const supplier = await this.prisma.supplier.findUnique({ where: { id: dto.supplierId } });
      if (!supplier) {
        throw new NotFoundException(`Supplier ${dto.supplierId} not found`);
      }
    }

    const productIds = [...new Set(dto.items.map((item) => item.productId))];
    if (productIds.length === 0) {
      return;
    }
    const found = await this.prisma.product.findMany({ where: { id: { in: productIds } }, select: { id: true } });
    const foundIds = new Set(found.map((product) => product.id));
    for (const productId of productIds) {
      if (!foundIds.has(productId)) {
        throw new NotFoundException(`Product ${productId} not found`);
      }
    }
  }

  /** Every remembered product must be one of the receipt lines. */
  private checkItemMatches(dto: SaveReceiptDto) {
    const lineProductIds = new Set(dto.items.map((item) => item.productId));
    for (const match of dto.itemMatches ?? []) {
      if (!lineProductIds.has(match.productId)) {
        throw new BadRequestException("Товар з пам'яті зіставлень не входить у прихід");
      }
    }
  }

  /** Remembers supplier item numbers for products; skipped when the receipt has no supplier. */
  private async saveItemMatches(tx: Prisma.TransactionClient, dto: SaveReceiptDto) {
    const supplierId = dto.supplierId;
    if (!supplierId) {
      return;
    }
    for (const match of dto.itemMatches ?? []) {
      await tx.supplierItemMatch.upsert({
        where: { supplierId_itemNo: { supplierId, itemNo: match.itemNo } },
        create: { supplierId, itemNo: match.itemNo, productId: match.productId },
        update: { productId: match.productId },
      });
    }
  }

  /** Explains why a draft-only change did nothing: the receipt is missing or already posted. */
  private async failNotDraft(db: Prisma.TransactionClient, id: number): Promise<never> {
    const receipt = await db.receipt.findUnique({ where: { id }, select: { id: true } });
    if (!receipt) {
      throw new NotFoundException(`Receipt ${id} not found`);
    }
    throw new BadRequestException('Posted receipt cannot be changed');
  }
}

function toItemData(item: ReceiptLineDto) {
  return {
    productId: item.productId,
    quantity: item.quantity,
    unitCost: item.unitCost,
    retailPrice: item.retailPrice ?? null,
  };
}
