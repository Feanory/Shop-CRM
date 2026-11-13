import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { buildProductFilter, buildProductOrder, normalizeScentNotes } from './product-search.js';
import {
  CreateProductDto,
  CreateReceiptDto,
  InventoryDto,
  ListProductsQueryDto,
  UpdateProductDto,
  WriteOffDto,
} from './products.dto.js';

const DEFAULT_PAGE_SIZE = 50;
const MAX_MOVEMENTS_IN_HISTORY = 300;

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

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
        throw new NotFoundException(`Product ${id} not found`);
      }
      // Decrease only if there is still enough stock: protects against a parallel sale.
      const result = await tx.product.updateMany({
        where: { id, stock: { gte: dto.quantity } },
        data: { stock: { decrement: dto.quantity } },
      });
      if (result.count === 0) {
        throw new BadRequestException(`Not enough stock: ${product.stock} left`);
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
        throw new NotFoundException(`Product ${id} not found`);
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
        throw new BadRequestException('Stock changed while counting, retry');
      }
      await tx.stockMovement.create({
        data: {
          productId: id,
          type: 'ADJUSTMENT',
          quantity: difference,
          unitCost: product.purchasePrice,
          note: dto.note ?? 'Інвентаризація',
        },
      });
      return tx.product.findUniqueOrThrow({ where: { id } });
    });
  }

  async get(id: number) {
    const product = await this.prisma.product.findUnique({ where: { id } });
    if (!product) {
      throw new NotFoundException(`Product ${id} not found`);
    }
    return product;
  }

  async findByBarcode(barcode: string) {
    const product = await this.prisma.product.findUnique({ where: { barcode } });
    if (!product) {
      throw new NotFoundException(`No product with barcode ${barcode}`);
    }
    return product;
  }

  create(dto: CreateProductDto) {
    return this.prisma.product.create({
      data: { ...dto, scentNotes: normalizeScentNotes(dto.scentNotes) },
    });
  }

  async update(id: number, dto: UpdateProductDto) {
    await this.get(id);
    const data = { ...dto };
    if (dto.scentNotes) {
      data.scentNotes = normalizeScentNotes(dto.scentNotes);
    }
    return this.prisma.product.update({ where: { id }, data });
  }

  /** Goods receipt: adds stock and writes a RECEIPT movement per item, all in one transaction. */
  receive(dto: CreateReceiptDto) {
    return this.prisma.$transaction(async (tx) => {
      for (const item of dto.items) {
        const productData: { stock: { increment: number }; purchasePrice?: number } = {
          stock: { increment: item.quantity },
        };
        if (item.unitCost !== undefined) {
          productData.purchasePrice = item.unitCost;
        }

        await tx.product.update({ where: { id: item.productId }, data: productData });
        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            type: 'RECEIPT',
            quantity: item.quantity,
            unitCost: item.unitCost,
            supplierId: dto.supplierId,
            note: dto.note,
          },
        });
      }
      return { received: dto.items.length };
    });
  }
}
