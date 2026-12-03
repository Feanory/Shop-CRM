import { Injectable } from '@nestjs/common';
import type { OrderList, OrderListItem } from '@crm/shared';
import type { Prisma } from '../generated/prisma/client.js';
import { escapeLike } from '../prisma/like-pattern.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { calculateOrderQuantity } from './order-quantity.js';
import { orderSum, orderTotal, sortOrderItems } from './order-list-rows.js';

const SOLD_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
const DEFAULT_DAYS = 14;

@Injectable()
export class OrderListService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Active products to reorder. Sold = sales minus returns over the last 30 days (each by its
   * own date, like ReportsService.summary), never below 0. Brand filter is exact, case-insensitive.
   */
  async orderList(days = DEFAULT_DAYS, brand?: string, now = new Date()): Promise<OrderList> {
    const start = new Date(now.getTime() - SOLD_WINDOW_MS);

    const soldRows = await this.prisma.$queryRaw<{ productId: number; quantity: number }[]>`
      SELECT "productId", SUM(quantity)::int AS quantity
      FROM (
        SELECT si."productId" AS "productId", si.quantity AS quantity
        FROM "SaleItem" si
        JOIN "Sale" s ON s.id = si."saleId"
        WHERE s."createdAt" BETWEEN ${start} AND ${now}
        UNION ALL
        SELECT si."productId" AS "productId", -ri.quantity AS quantity
        FROM "SaleReturnItem" ri
        JOIN "SaleItem" si ON si.id = ri."saleItemId"
        JOIN "SaleReturn" r ON r.id = ri."returnId"
        WHERE r."createdAt" BETWEEN ${start} AND ${now}
      ) movements
      GROUP BY "productId"`;
    const soldById = new Map(soldRows.map((row) => [row.productId, row.quantity]));

    const where: Prisma.ProductWhereInput = { isActive: true };
    if (brand) {
      // Prisma turns equals + insensitive into ILIKE, so the value is escaped to stay an exact match.
      where.brand = { equals: escapeLike(brand), mode: 'insensitive' };
    }

    const products = await this.prisma.product.findMany({
      where,
      select: { id: true, sku: true, name: true, brand: true, stock: true, minStock: true, purchasePrice: true },
    });

    const items: OrderListItem[] = [];
    for (const product of products) {
      const sold = Math.max(soldById.get(product.id) ?? 0, 0);
      const order = calculateOrderQuantity({ sold, stock: product.stock, minStock: product.minStock, days });
      if (order <= 0) {
        continue;
      }
      items.push({
        productId: product.id,
        sku: product.sku,
        name: product.name,
        brand: product.brand,
        stock: product.stock,
        sold,
        order,
        sum: orderSum(order, product.purchasePrice),
      });
    }

    const sorted = sortOrderItems(items);
    return { days, brand: brand || null, items: sorted, total: orderTotal(sorted) };
  }
}
