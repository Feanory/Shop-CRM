import { Injectable } from '@nestjs/common';
import { STOCK_CORRECTION_NOTE } from '@crm/shared/system-notes';
import { CodedException } from '../common/coded-exception.js';
import { isUniqueViolation } from '../common/unique-violation.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ReceiptsService } from '../receipts/receipts.service.js';
import { buildProductFilter, buildProductOrder, normalizeScentNotes } from './product-search.js';
import {
  CreateProductDto,
  CreateReceiptDto,
  InventoryDto,
  ListProductsQueryDto,
  UpdateProductDto,
  WriteOffDto,
} from './products.dto.js';
import { deriveTypeTranslation } from './type-translation.js';

const DEFAULT_PAGE_SIZE = 50;
const MAX_MOVEMENTS_IN_HISTORY = 300;

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly receipts: ReceiptsService,
  ) {}

  /** One page of products plus the total count for the pager. */
  async list(query: ListProductsQueryDto = {}) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
    const where = buildProductFilter(query, this.prisma.product.fields.minStock);

    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        orderBy: buildProductOrder(query.sort, query.order),
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.product.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  /** Brands and categories with product counts, for the filter dropdowns. */
  async filterOptions() {
    const [brands, categories] = await Promise.all([
      this.prisma.product.groupBy({
        by: ['brand'],
        where: { isActive: true, brand: { not: null } },
        _count: true,
        orderBy: { brand: 'asc' },
      }),
      this.prisma.product.groupBy({
        by: ['category'],
        where: { isActive: true, category: { not: null } },
        _count: true,
        orderBy: { category: 'asc' },
      }),
    ]);
    return {
      brands: brands.map((row) => ({ value: row.brand as string, count: row._count })),
      categories: categories.map((row) => ({ value: row.category as string, count: row._count })),
    };
  }

  /** Stock movements of one product, newest first. */
  async movements(id: number) {
    await this.get(id);
    return this.prisma.stockMovement.findMany({
      where: { productId: id },
      include: { supplier: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: MAX_MOVEMENTS_IN_HISTORY,
    });
  }

  /** Removes units from stock (damaged, expired, tester...) and logs a WRITE_OFF movement. */
  writeOff(id: number, dto: WriteOffDto) {
    return this.prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({ where: { id } });
      if (!product) {
        throw new CodedException('PRODUCT_NOT_FOUND', { id });
      }
      // Decrease only if there is still enough stock: protects against a parallel sale.
      const result = await tx.product.updateMany({
        where: { id, stock: { gte: dto.quantity } },
        data: { stock: { decrement: dto.quantity } },
      });
      if (result.count === 0) {
        throw new CodedException('NOT_ENOUGH_STOCK', { stock: product.stock });
      }
      await tx.stockMovement.create({
        data: {
          productId: id,
          type: 'WRITE_OFF',
          quantity: -dto.quantity,
          unitCost: product.purchasePrice,
          note: dto.reason,
        },
      });
      return tx.product.findUniqueOrThrow({ where: { id } });
    });
  }

  /** Sets stock to the counted amount and logs the difference as an ADJUSTMENT movement. */
  inventory(id: number, dto: InventoryDto) {
    return this.prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({ where: { id } });
      if (!product) {
        throw new CodedException('PRODUCT_NOT_FOUND', { id });
      }
      const difference = dto.actualStock - product.stock;
      if (difference === 0) {
        return product;
      }
      // Only if nobody changed the stock since we read it.
      const result = await tx.product.updateMany({
        where: { id, stock: product.stock },
        data: { stock: dto.actualStock },
      });
      if (result.count === 0) {
        throw new CodedException('STOCK_CHANGED_RETRY');
      }
      await tx.stockMovement.create({
        data: {
          productId: id,
          type: 'ADJUSTMENT',
          quantity: difference,
          unitCost: product.purchasePrice,
          note: dto.note ?? STOCK_CORRECTION_NOTE,
        },
      });
      return tx.product.findUniqueOrThrow({ where: { id } });
    });
  }

  async get(id: number) {
    const product = await this.prisma.product.findUnique({ where: { id } });
    if (!product) {
      throw new CodedException('PRODUCT_NOT_FOUND', { id });
    }
    return product;
  }

  async findByBarcode(barcode: string) {
    const product = await this.prisma.product.findUnique({ where: { barcode } });
    if (!product) {
      throw new CodedException('BARCODE_NOT_FOUND', { barcode });
    }
    return product;
  }

  async create(dto: CreateProductDto) {
    try {
      return await this.saveNewProduct(dto);
    } catch (error) {
      throw await this.explainTakenCode(error, dto);
    }
  }

  private saveNewProduct(dto: CreateProductDto) {
    const { invoiceLine, ...productData } = dto;
    return this.prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: { ...productData, scentNotes: normalizeScentNotes(productData.scentNotes) },
      });
      const translation = invoiceLine ? deriveTypeTranslation(productData.name, invoiceLine) : null;
      if (translation) {
        await tx.productTypeTranslation.upsert({
          where: { source: translation.source },
          create: translation,
          update: { target: translation.target },
        });
      }
      return product;
    });
  }

  async update(id: number, dto: UpdateProductDto) {
    await this.get(id);
    const data = { ...dto };
    if (dto.scentNotes) {
      data.scentNotes = normalizeScentNotes(dto.scentNotes);
    }
    try {
      return await this.prisma.product.update({ where: { id }, data });
    } catch (error) {
      throw await this.explainTakenCode(error, dto);
    }
  }

  /** A taken SKU or barcode becomes an error that names the product using it; other errors stay as they are. */
  private async explainTakenCode(error: unknown, dto: UpdateProductDto): Promise<unknown> {
    if (dto.sku && isUniqueViolation(error, 'sku')) {
      const owner = await this.prisma.product.findUnique({ where: { sku: dto.sku }, select: { name: true } });
      return owner ? new CodedException('SKU_TAKEN', { sku: dto.sku, name: owner.name }) : error;
    }
    if (dto.barcode && isUniqueViolation(error, 'barcode')) {
      const owner = await this.prisma.product.findUnique({ where: { barcode: dto.barcode }, select: { name: true } });
      return owner ? new CodedException('BARCODE_TAKEN', { barcode: dto.barcode, name: owner.name }) : error;
    }
    return error;
  }

  /** Quick goods receipt (e.g. from the product card): saved as a receipt document and posted at once. */
  receive(dto: CreateReceiptDto) {
    return this.receipts.quickReceive(dto);
  }
}
