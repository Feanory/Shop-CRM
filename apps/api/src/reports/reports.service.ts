import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { resolveReportPeriod } from './report-period.js';

const TOP_PRODUCTS_COUNT = 10;

export interface LowStockRow {
  id: number;
  name: string;
  stock: number;
  minStock: number;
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

  /** Revenue, number of receipts and top products for a period (default: today). */
  async summary(from?: string, to?: string) {
    const { start, end } = resolveReportPeriod(from, to);
    const salesInPeriod = { createdAt: { gte: start, lte: end } };

    const [totals, topItems] = await Promise.all([
      this.prisma.sale.aggregate({ where: salesInPeriod, _sum: { total: true }, _count: true }),
      this.prisma.saleItem.groupBy({
        by: ['productId'],
        where: { sale: salesInPeriod },
        _sum: { quantity: true },
        orderBy: { _sum: { quantity: 'desc' } },
        take: TOP_PRODUCTS_COUNT,
      }),
    ]);

    const products = await this.prisma.product.findMany({
      where: { id: { in: topItems.map((item) => item.productId) } },
      select: { id: true, name: true },
    });
    const nameById = new Map(products.map((product) => [product.id, product.name]));

    return {
      from: start.toISOString(),
      to: end.toISOString(),
      revenue: totals._sum.total ?? 0,
      receipts: totals._count,
      topProducts: topItems.map((item) => ({
        productId: item.productId,
        name: nameById.get(item.productId),
        quantity: item._sum.quantity ?? 0,
      })),
    };
  }
}
