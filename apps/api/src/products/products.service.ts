import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { buildProductSearch, normalizeScentNotes } from './product-search.js';
import { CreateProductDto, CreateReceiptDto, UpdateProductDto } from './products.dto.js';

const MAX_PRODUCTS_IN_LIST = 200;

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  list(query?: string) {
    return this.prisma.product.findMany({
      where: buildProductSearch(query),
      orderBy: { name: 'asc' },
      take: MAX_PRODUCTS_IN_LIST,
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

  update(id: number, dto: UpdateProductDto) {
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
