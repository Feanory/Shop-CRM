import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { FiscalService } from './fiscal.service.js';
import { calculateSaleTotals } from './sale-totals.js';
import { CreateSaleDto } from './sales.dto.js';

const MAX_SALES_IN_LIST = 500;

/** What we load together with a sale when returning it to the client. */
const WITH_ITEMS = { items: { include: { product: true } } } satisfies Prisma.SaleInclude;
const WITH_ITEMS_AND_CUSTOMER = { ...WITH_ITEMS, customer: true } satisfies Prisma.SaleInclude;

@Injectable()
export class SalesService {
  private readonly logger = new Logger(SalesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly fiscal: FiscalService,
  ) {}

  /**
   * 1. Saves the sale and decreases stock in one DB transaction.
   * 2. Then fiscalizes it. A PRRO outage must not lose the sale, so failures only mark it FAILED.
   */
  async create(dto: CreateSaleDto) {
    const sale = await this.saveSale(dto);
    return this.fiscalize(sale.id);
  }

  list(from?: string, to?: string) {
    const createdAt: Prisma.DateTimeFilter = {};
    if (from) createdAt.gte = new Date(from);
    if (to) createdAt.lte = new Date(to);

    return this.prisma.sale.findMany({
      where: { createdAt },
      include: WITH_ITEMS_AND_CUSTOMER,
      orderBy: { createdAt: 'desc' },
      take: MAX_SALES_IN_LIST,
    });
  }

  async get(id: number) {
    const sale = await this.prisma.sale.findUnique({ where: { id }, include: WITH_ITEMS_AND_CUSTOMER });
    if (!sale) {
      throw new NotFoundException(`Sale ${id} not found`);
    }
    return sale;
  }

  private saveSale(dto: CreateSaleDto) {
    return this.prisma.$transaction(async (tx) => {
      const productIds = dto.items.map((item) => item.productId);
      const products = await tx.product.findMany({ where: { id: { in: productIds } } });
      const productsById = new Map(products.map((product) => [product.id, product]));

      const totals = calculateSaleTotals(dto.items, productsById, {
        amount: dto.discount,
        percent: dto.discountPercent,
      });

      let customerId: number | undefined;
      if (dto.customerPhone) {
        const customer = await tx.customer.upsert({
          where: { phone: dto.customerPhone },
          update: {},
          create: { phone: dto.customerPhone },
        });
        customerId = customer.id;
      }

      const sale = await tx.sale.create({
        data: {
          customerId,
          subtotal: totals.subtotal,
          discount: totals.discount,
          total: totals.total,
          paymentMethod: dto.paymentMethod,
          items: {
            create: dto.items.map((item) => {
              const product = productsById.get(item.productId)!;
              return {
                productId: item.productId,
                quantity: item.quantity,
                price: product.retailPrice,
                unitCost: product.purchasePrice,
              };
            }),
          },
        },
      });

      for (const item of dto.items) {
        // Decrease only if there is still enough stock: protects against two checkouts at once.
        const result = await tx.product.updateMany({
          where: { id: item.productId, stock: { gte: item.quantity } },
          data: { stock: { decrement: item.quantity } },
        });
        if (result.count === 0) {
          throw new BadRequestException(`Stock changed for product ${item.productId}, retry`);
        }

        await tx.stockMovement.create({
          data: { productId: item.productId, type: 'SALE', quantity: -item.quantity, saleId: sale.id },
        });
      }

      return sale;
    });
  }

  private async fiscalize(saleId: number) {
    try {
      const result = await this.fiscal.fiscalize({ id: saleId });
      return await this.prisma.sale.update({
        where: { id: saleId },
        data: { fiscalStatus: result.status, fiscalId: result.fiscalId },
        include: WITH_ITEMS,
      });
    } catch (error) {
      this.logger.error(`Fiscalization failed for sale ${saleId}`, error as Error);
      return this.prisma.sale.update({
        where: { id: saleId },
        data: { fiscalStatus: 'FAILED' },
        include: WITH_ITEMS,
      });
    }
  }
}
