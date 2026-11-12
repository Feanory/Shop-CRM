import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { FiscalService } from './fiscal.service.js';
import { CreateSaleDto } from './sales.dto.js';

@Injectable()
export class SalesService {
  private readonly logger = new Logger(SalesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly fiscal: FiscalService,
  ) {}

  async create(dto: CreateSaleDto) {
    const sale = await this.prisma.$transaction(async (tx) => {
      const ids = dto.items.map((i) => i.productId);
      const products = await tx.product.findMany({ where: { id: { in: ids } } });
      const byId = new Map(products.map((p) => [p.id, p]));

      let subtotal = new Prisma.Decimal(0);
      for (const item of dto.items) {
        const p = byId.get(item.productId);
        if (!p) throw new NotFoundException(`Product ${item.productId} not found`);
        if (p.stock < item.quantity) {
          throw new BadRequestException(`Not enough stock for "${p.name}": ${p.stock} left`);
        }
        subtotal = subtotal.add(p.retailPrice.mul(item.quantity));
      }

      const discount = new Prisma.Decimal(dto.discount ?? 0);
      if (discount.gt(subtotal)) throw new BadRequestException('Discount exceeds subtotal');

      const customer = dto.customerPhone
        ? await tx.customer.upsert({
            where: { phone: dto.customerPhone },
            update: {},
            create: { phone: dto.customerPhone },
          })
        : null;

      const created = await tx.sale.create({
        data: {
          customerId: customer?.id,
          subtotal,
          discount,
          total: subtotal.sub(discount),
          paymentMethod: dto.paymentMethod,
          items: {
            create: dto.items.map((i) => ({
              productId: i.productId,
              quantity: i.quantity,
              price: byId.get(i.productId)!.retailPrice,
            })),
          },
        },
        include: { items: { include: { product: true } } },
      });

      for (const item of dto.items) {
        // Conditional decrement guards against overselling under concurrent checkouts.
        const res = await tx.product.updateMany({
          where: { id: item.productId, stock: { gte: item.quantity } },
          data: { stock: { decrement: item.quantity } },
        });
        if (res.count === 0) {
          throw new BadRequestException(`Stock changed for product ${item.productId}, retry`);
        }
        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            type: 'SALE',
            quantity: -item.quantity,
            saleId: created.id,
          },
        });
      }

      return created;
    });

    // Fiscalize outside the DB transaction: a PRRO outage must not lose the sale.
    try {
      const result = await this.fiscal.fiscalize(sale);
      return this.prisma.sale.update({
        where: { id: sale.id },
        data: { fiscalStatus: result.status, fiscalId: result.fiscalId },
        include: { items: { include: { product: true } } },
      });
    } catch (err) {
      this.logger.error(`Fiscalization failed for sale ${sale.id}`, err as Error);
      return this.prisma.sale.update({
        where: { id: sale.id },
        data: { fiscalStatus: 'FAILED' },
        include: { items: { include: { product: true } } },
      });
    }
  }

  list(from?: string, to?: string) {
    return this.prisma.sale.findMany({
      where: {
        createdAt: {
          ...(from ? { gte: new Date(from) } : {}),
          ...(to ? { lte: new Date(to) } : {}),
        },
      },
      include: { items: { include: { product: true } }, customer: true },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
  }

  async get(id: number) {
    const sale = await this.prisma.sale.findUnique({
      where: { id },
      include: { items: { include: { product: true } }, customer: true },
    });
    if (!sale) throw new NotFoundException(`Sale ${id} not found`);
    return sale;
  }
}
