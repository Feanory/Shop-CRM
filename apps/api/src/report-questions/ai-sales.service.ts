import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { escapeLike } from '../prisma/like-pattern.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { kyivDayRange, kyivToday } from '../sales/kyiv-day.js';

export const AI_MAX_ROWS = 100;
const DAY_MS = 24 * 60 * 60 * 1000;

export type ProductSalesRow = {
  name: string;
  sku: string;
  brand: string | null;
  quantity: number;
  revenue: string;
};

export type DeadStockRow = {
  name: string;
  sku: string;
  brand: string | null;
  stock: number;
  lastSaleAt: string | null;
};

export interface AiRows<Row> {
  total: number;
  rows: Row[];
}

const totalOf = (rows: { total: number | bigint }[]): number => {
  if (rows.length === 0) {
    return 0;
  }
  return Number(rows[0].total);
};

/** Wraps the model's text in % after escaping it, so it is matched literally. */
const likePattern = (query: string): string => `%${escapeLike(query)}%`;

/**
 * Queries written for the AI tools. They never read purchase prices or unit costs,
 * not even for ordering, so nothing about cost can leak into a model answer.
 */
@Injectable()
export class AiSalesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Units and revenue per product for Kyiv days from..to, net of returns by the return's own date. */
  async productSales(args: { from: string; to: string; query?: string }): Promise<AiRows<ProductSalesRow>> {
    const start = kyivDayRange(args.from).gte;
    const end = kyivDayRange(args.to).lt;
    // No query matches every product by name.
    let pattern = '%';
    if (args.query) {
      pattern = likePattern(args.query);
    }

    const rows = await this.prisma.$queryRaw<
      {
        name: string;
        sku: string;
        brand: string | null;
        quantity: number;
        revenue: Prisma.Decimal;
        total: number | bigint;
      }[]
    >`
      SELECT p.name AS name, p.sku AS sku, p.brand AS brand,
             l.quantity AS quantity, l.revenue AS revenue,
             COUNT(*) OVER () AS total
      FROM (
        SELECT "productId", SUM(quantity)::int AS quantity, SUM(revenue) AS revenue
        FROM (
          SELECT si."productId" AS "productId", si.quantity AS quantity,
                 si.price * si.quantity - si.discount AS revenue
          FROM "SaleItem" si
          JOIN "Sale" s ON s.id = si."saleId"
          WHERE s."createdAt" >= ${start} AND s."createdAt" < ${end}
          UNION ALL
          SELECT si."productId" AS "productId", -ri.quantity AS quantity, -ri.amount AS revenue
          FROM "SaleReturnItem" ri
          JOIN "SaleReturn" r ON r.id = ri."returnId"
          JOIN "SaleItem" si ON si.id = ri."saleItemId"
          WHERE r."createdAt" >= ${start} AND r."createdAt" < ${end}
        ) movements
        GROUP BY "productId"
        HAVING SUM(quantity) > 0
      ) l
      JOIN "Product" p ON p.id = l."productId"
      WHERE p.name ILIKE ${pattern} OR p.sku ILIKE ${pattern} OR p.brand ILIKE ${pattern}
      ORDER BY quantity DESC, p.id ASC
      LIMIT ${AI_MAX_ROWS}`;

    return {
      total: totalOf(rows),
      rows: rows.map((row) => ({
        name: row.name,
        sku: row.sku,
        brand: row.brand,
        quantity: row.quantity,
        revenue: new Prisma.Decimal(row.revenue).toFixed(2),
      })),
    };
  }

  /** Active products in stock with no sale in the last `days` days, largest stock first. */
  async deadStock(args: { days: number }, now: Date): Promise<AiRows<DeadStockRow>> {
    const since = new Date(now.getTime() - args.days * DAY_MS);

    const rows = await this.prisma.$queryRaw<
      {
        name: string;
        sku: string;
        brand: string | null;
        stock: number;
        lastSaleAt: Date | null;
        total: number | bigint;
      }[]
    >`
      SELECT p.name AS name, p.sku AS sku, p.brand AS brand, p.stock AS stock,
             (SELECT MAX(s."createdAt") FROM "SaleItem" si JOIN "Sale" s ON s.id = si."saleId"
               WHERE si."productId" = p.id) AS "lastSaleAt",
             COUNT(*) OVER () AS total
      FROM "Product" p
      WHERE p."isActive" = true AND p.stock > 0
        AND NOT EXISTS (
          SELECT 1 FROM "SaleItem" si JOIN "Sale" s ON s.id = si."saleId"
          WHERE si."productId" = p.id AND s."createdAt" >= ${since})
      ORDER BY stock DESC, name ASC
      LIMIT ${AI_MAX_ROWS}`;

    return {
      total: totalOf(rows),
      rows: rows.map((row) => ({
        name: row.name,
        sku: row.sku,
        brand: row.brand,
        stock: row.stock,
        lastSaleAt: row.lastSaleAt ? kyivToday(row.lastSaleAt) : null,
      })),
    };
  }
}
