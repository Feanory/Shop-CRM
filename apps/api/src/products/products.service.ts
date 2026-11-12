import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateProductDto, CreateReceiptDto, UpdateProductDto } from './products.dto.js';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  list(q?: string) {
    return this.prisma.product.findMany({
      where: {
        isActive: true,
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { brand: { contains: q, mode: 'insensitive' } },
                { sku: { contains: q, mode: 'insensitive' } },
                { barcode: q },
                { scentNotes: { has: q.toLowerCase() } },
              ],
            }
          : {}),
      },
      orderBy: { name: 'asc' },
      take: 200,
    });
  }

  async get(id: number) {
    const product = await this.prisma.product.findUnique({ where: { id } });
    if (!product) throw new NotFoundException(`Product ${id} not found`);
    return product;
  }

  async findByBarcode(barcode: string) {
    const product = await this.prisma.product.findUnique({ where: { barcode } });
    if (!product) throw new NotFoundException(`No product with barcode ${barcode}`);
    return product;
  }

  create(dto: CreateProductDto) {
    return this.prisma.product.create({
      data: { ...dto, scentNotes: dto.scentNotes?.map((n) => n.toLowerCase()) ?? [] },
    });
  }

  update(id: number, dto: UpdateProductDto) {
    return this.prisma.product.update({ where: { id }, data: dto });
  }

  /** Adds stock and writes RECEIPT movements in one transaction. */
  receive(dto: CreateReceiptDto) {
    return this.prisma.$transaction(async (tx) => {
      for (const item of dto.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: {
            stock: { increment: item.quantity },
            ...(item.unitCost !== undefined ? { purchasePrice: item.unitCost } : {}),
          },
        });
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
