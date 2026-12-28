import { Injectable, Logger } from '@nestjs/common';
import type { SaleDetail, SalesChannel } from '@crm/shared';
import { CodedException } from '../common/coded-exception.js';
import type { Prisma } from '../generated/prisma/client.js';
import { ErrorReporter } from '../error-tracking/error-reporter.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ChannelSurchargeService } from './channel-surcharge.service.js';
import { FiscalService } from './fiscal.service.js';
import { kyivDayRange, kyivToday } from './kyiv-day.js';
import { toSaleDetail, toSaleListItem } from './sale-view.js';
import { calculateSaleTotals } from './sale-totals.js';
import { CreateSaleDto } from './sales.dto.js';

/** What we load together with a sale when returning it to the client. */
const WITH_ITEMS = { items: { include: { product: true } } } satisfies Prisma.SaleInclude;

/** Largest value of a PostgreSQL `integer` column. */
const MAX_SALE_ID = 2147483647;

@Injectable()
export class SalesService {
  private readonly logger = new Logger(SalesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly fiscal: FiscalService,
    private readonly reporter: ErrorReporter,
    private readonly surcharge: ChannelSurchargeService,
  ) {}

  /**
   * 1. Saves the sale and decreases stock in one DB transaction.
   * 2. Then fiscalizes it. A PRRO outage must not lose the sale, so failures only mark it FAILED.
   */
  async create(dto: CreateSaleDto, userId: number | null) {
    const sale = await this.saveSale(dto, userId);
    return this.fiscalize(sale.id);
  }

  async list(date?: string) {
    const day = date ?? kyivToday(new Date());
    const { gte, lt } = kyivDayRange(day);

    const sales = await this.prisma.sale.findMany({
      where: { createdAt: { gte, lt } },
      include: {
        items: { select: { quantity: true, returnedQuantity: true } },
        user: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return sales.map(toSaleListItem);
  }

  async get(id: number) {
    // Sale ids are 32-bit integers in PostgreSQL; a larger id cannot exist and would make Prisma fail.
    if (id > MAX_SALE_ID) {
      throw new CodedException('SALE_NOT_FOUND', { id });
    }
    const sale = await this.prisma.sale.findUnique({
      where: { id },
      include: {
        items: { include: { product: true } },
        customer: true,
        user: { select: { name: true } },
        returns: {
          orderBy: { createdAt: 'asc' },
          include: { items: true, user: { select: { name: true } } },
        },
      },
    });
    if (!sale) {
      throw new CodedException('SALE_NOT_FOUND', { id });
    }
    return toSaleDetail(sale);
  }

  /** Corrects the channel for the reports. The amounts of the sale stay as they were paid. */
  async changeChannel(id: number, channel: SalesChannel): Promise<SaleDetail> {
    const sale = await this.get(id);
    if (sale.source !== 'POS') {
      throw new CodedException('CHANNEL_ONLY_TILL_SALES');
    }
    await this.prisma.sale.update({ where: { id }, data: { channel } });
    return { ...sale, channel };
  }

  private saveSale(dto: CreateSaleDto, userId: number | null) {
    return this.prisma.$transaction(async (tx) => {
      const productIds = dto.items.map((item) => item.productId);
      const products = await tx.product.findMany({ where: { id: { in: productIds } } });
      const productsById = new Map(products.map((product) => [product.id, product]));

      // A till page opened before channels existed sends none and sells at base prices.
      const channel = dto.channel ?? 'INSTAGRAM';
      const surchargePercent = await this.surcharge.percentFor(channel, tx);
      if (channel === 'HOROSHOP' && !surchargePercent.eq(dto.surchargePercent ?? -1)) {
        throw new CodedException('PRICES_CHANGED');
      }

      const totals = calculateSaleTotals(
        dto.items,
        productsById,
        { amount: dto.discount, percent: dto.discountPercent },
        surchargePercent,
      );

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
          channel,
          customerId,
          userId,
          subtotal: totals.subtotal,
          discount: totals.discount,
          total: totals.total,
          paymentMethod: dto.paymentMethod,
          items: {
            create: totals.lines.map((line) => ({
              productId: line.productId,
              quantity: line.quantity,
              price: line.price,
              basePrice: line.basePrice,
              discount: line.discount,
              unitCost: productsById.get(line.productId)!.purchasePrice,
            })),
          },
        },
      });

      for (const item of dto.items) {
        // Stock may go negative (selling ahead of a receipt is allowed); only archived products are refused.
        // The isActive filter also catches a product archived after it was read above.
        const result = await tx.product.updateMany({
          where: { id: item.productId, isActive: true },
          data: { stock: { decrement: item.quantity } },
        });
        if (result.count === 0) {
          throw new CodedException('PRODUCT_ARCHIVED', { name: productsById.get(item.productId)!.name });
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
      this.reporter.warn('Fiscalization failed', error, { kind: 'sale', number: String(saleId) });
      return this.prisma.sale.update({
        where: { id: saleId },
        data: { fiscalStatus: 'FAILED' },
        include: WITH_ITEMS,
      });
    }
  }
}
