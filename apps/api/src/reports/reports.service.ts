import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { resolveReportPeriod } from './report-period.js';
import type { MovementTypeFilter, ReportGroup } from './reports.dto.js';

const TOP_PRODUCTS_COUNT = 10;
const MAX_ROWS = 500;
const DEFAULT_DEAD_STOCK_DAYS = 60;
const DAY_MS = 24 * 60 * 60 * 1000;
/** Days in sales-by-day are local store days, not UTC days. */
const STORE_TIME_ZONE = 'Europe/Kyiv';

export interface LowStockRow {
  id: number;
  name: string;
  stock: number;
  minStock: number;
}

/**
 * Column for GROUP BY. Only whitelisted names get here (the DTO validates groupBy),
 * so building the identifier with Prisma.raw is safe.
 */
function groupColumn(groupBy: ReportGroup = 'brand', tableAlias = ''): Prisma.Sql {
  const column = groupBy === 'category' ? '"category"' : '"brand"';
  if (tableAlias) {
    return Prisma.raw(`${tableAlias}.${column}`);
  }
  return Prisma.raw(column);
}

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Active products at or below their minimum stock. */
  lowStock() {
    // Comparing two columns is not possible in Prisma's `where`, so this is raw SQL.
    return this.prisma.$queryRaw<LowStockRow[]>`
      SELECT id, name, stock, "minStock" FROM "Product"
      WHERE "isActive" = true AND stock <= "minStock"
      ORDER BY stock ASC`;
  }

  /**
   * Net revenue (sales minus returns), returns total, receipt count and net top products
   * for a period (default: today). Returns count in the period they were made.
   */
  async summary(from?: string, to?: string) {
    const { start, end } = resolveReportPeriod(from, to);
    const inPeriod = { createdAt: { gte: start, lte: end } };

    const [salesTotals, returnTotals, topItems] = await Promise.all([
      this.prisma.sale.aggregate({ where: inPeriod, _sum: { total: true }, _count: true }),
      this.prisma.saleReturn.aggregate({ where: inPeriod, _sum: { total: true } }),
      this.prisma.$queryRaw<{ productId: number; quantity: number }[]>`
        SELECT "productId", SUM(quantity)::int AS quantity
        FROM (
          SELECT si."productId" AS "productId", si.quantity AS quantity
          FROM "SaleItem" si
          JOIN "Sale" s ON s.id = si."saleId"
          WHERE s."createdAt" BETWEEN ${start} AND ${end}
          UNION ALL
          SELECT si."productId" AS "productId", -ri.quantity AS quantity
          FROM "SaleReturnItem" ri
          JOIN "SaleItem" si ON si.id = ri."saleItemId"
          JOIN "SaleReturn" r ON r.id = ri."returnId"
          WHERE r."createdAt" BETWEEN ${start} AND ${end}
        ) movements
        GROUP BY "productId"
        HAVING SUM(quantity) > 0
        ORDER BY quantity DESC
        LIMIT ${TOP_PRODUCTS_COUNT}`,
    ]);

    const products = await this.prisma.product.findMany({
      where: { id: { in: topItems.map((item) => item.productId) } },
      select: { id: true, name: true },
    });
    const nameById = new Map(products.map((product) => [product.id, product.name]));

    const salesTotal = new Prisma.Decimal(salesTotals._sum.total ?? 0);
    const returnsTotal = new Prisma.Decimal(returnTotals._sum.total ?? 0);

    return {
      from: start.toISOString(),
      to: end.toISOString(),
      revenue: salesTotal.minus(returnsTotal).toFixed(2),
      returns: returnsTotal.toFixed(2),
      receipts: salesTotals._count,
      topProducts: topItems.map((item) => ({
        productId: item.productId,
        name: nameById.get(item.productId),
        quantity: item.quantity,
      })),
    };
  }

  /** Revenue and receipt count per local day. */
  /**
   * Receipts, discounts, revenue, cost and gross profit per local day.
   * Revenue is what was paid (after discounts); cost is the purchase price at the moment of sale.
   */
  salesByDay(from?: string, to?: string) {
    const { start, end } = resolveReportPeriod(from, to);
    return this.prisma.$queryRaw`
      SELECT to_char((s."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${STORE_TIME_ZONE}, 'YYYY-MM-DD') AS day,
             COUNT(*)::int AS receipts,
             SUM(s.discount) AS discount,
             SUM(s.total) AS revenue,
             SUM(c.cost) AS cost,
             SUM(s.total - c.cost) AS profit
      FROM "Sale" s
      JOIN (
        SELECT "saleId", SUM("unitCost" * quantity) AS cost
        FROM "SaleItem"
        GROUP BY "saleId"
      ) c ON c."saleId" = s.id
      WHERE s."createdAt" BETWEEN ${start} AND ${end}
      GROUP BY day
      ORDER BY day`;
  }

  /**
   * Units, discounts, revenue, cost and gross profit per brand or category.
   * Revenue is what was paid: each line stores its whole discount (own + share of the receipt discount).
   * Cost is the purchase price at the moment of sale.
   */
  salesByGroup(groupBy: ReportGroup | undefined, from?: string, to?: string) {
    const { start, end } = resolveReportPeriod(from, to);
    const column = groupColumn(groupBy, 'p');
    return this.prisma.$queryRaw`
      SELECT COALESCE(${column}, '—') AS "group",
             SUM(si.quantity)::int AS quantity,
             SUM(si.discount) AS discount,
             SUM(si.price * si.quantity - si.discount) AS revenue,
             SUM(si."unitCost" * si.quantity) AS cost,
             SUM(si.price * si.quantity - si.discount - si."unitCost" * si.quantity) AS profit
      FROM "SaleItem" si
      JOIN "Sale" s ON s.id = si."saleId"
      JOIN "Product" p ON p.id = si."productId"
      WHERE s."createdAt" BETWEEN ${start} AND ${end}
      GROUP BY 1
      ORDER BY revenue DESC`;
  }

  /** What is on the shelf right now: units and value at cost and at retail, per brand or category. */
  stockValue(groupBy?: ReportGroup) {
    const column = groupColumn(groupBy);
    return this.prisma.$queryRaw`
      SELECT COALESCE(${column}, '—') AS "group",
             COUNT(*)::int AS products,
             SUM(stock)::int AS units,
             SUM(stock * "purchasePrice") AS "costValue",
             SUM(stock * "retailPrice") AS "retailValue"
      FROM "Product"
      WHERE "isActive" = true AND stock > 0
      GROUP BY 1
      ORDER BY "retailValue" DESC`;
  }

  /** Sale lines sold with a discount (own or a share of the receipt discount), newest first. */
  discountedLines(from?: string, to?: string) {
    const { start, end } = resolveReportPeriod(from, to);
    return this.prisma.saleItem.findMany({
      where: { discount: { gt: 0 }, sale: { createdAt: { gte: start, lte: end } } },
      select: {
        id: true,
        quantity: true,
        price: true,
        discount: true,
        sale: { select: { id: true, createdAt: true } },
        product: { select: { id: true, sku: true, name: true, brand: true } },
      },
      orderBy: [{ sale: { createdAt: 'desc' } }, { id: 'asc' }],
      take: MAX_ROWS,
    });
  }

  /** Stock movements journal for a period, optionally of one type (e.g. all write-offs). */
  movements(from?: string, to?: string, type?: MovementTypeFilter) {
    const { start, end } = resolveReportPeriod(from, to);
    const where: Prisma.StockMovementWhereInput = { createdAt: { gte: start, lte: end } };
    if (type) {
      where.type = type;
    }
    return this.prisma.stockMovement.findMany({
      where,
      include: { product: { select: { id: true, sku: true, name: true, brand: true } } },
      orderBy: { createdAt: 'desc' },
      take: MAX_ROWS,
    });
  }

  /**
   * Products in stock that have not sold for `days` days, most money frozen first.
   * Uses sales, not SALE movements, so imported history (which has no movements) counts too.
   */
  deadStock(days = DEFAULT_DEAD_STOCK_DAYS, now = new Date()) {
    const since = new Date(now.getTime() - days * DAY_MS);
    return this.prisma.$queryRaw`
      SELECT p.id, p.sku, p.name, p.brand, p.category, p.stock,
             p.stock * p."purchasePrice" AS "costValue",
             (SELECT MAX(s."createdAt") FROM "SaleItem" si JOIN "Sale" s ON s.id = si."saleId"
               WHERE si."productId" = p.id) AS "lastSaleAt"
      FROM "Product" p
      WHERE p."isActive" = true AND p.stock > 0
        AND NOT EXISTS (
          SELECT 1 FROM "SaleItem" si JOIN "Sale" s ON s.id = si."saleId"
          WHERE si."productId" = p.id AND s."createdAt" >= ${since})
      ORDER BY "costValue" DESC
      LIMIT ${MAX_ROWS}`;
  }
}
