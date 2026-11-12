import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async lowStock() {
    // Column-to-column comparison is not expressible in Prisma's where, so use raw SQL.
    return this.prisma.$queryRaw<
      { id: number; name: string; stock: number; minStock: number }[]
    >`SELECT id, name, stock, "minStock" FROM "Product"
      WHERE "isActive" = true AND stock <= "minStock"
      ORDER BY stock ASC`;
  }

  async summary(from?: string, to?: string) {
    const start = from ? new Date(from) : startOfToday();
    const end = to ? new Date(to) : new Date();
    const where = { createdAt: { gte: start, lte: end } };

    const [totals, top] = await Promise.all([
      this.prisma.sale.aggregate({ where, _sum: { total: true }, _count: true }),
      this.prisma.saleItem.groupBy({
        by: ['productId'],
        where: { sale: where },
        _sum: { quantity: true },
        orderBy: { _sum: { quantity: 'desc' } },
        take: 10,
      }),
    ]);

    const names = await this.prisma.product.findMany({
      where: { id: { in: top.map((t) => t.productId) } },
      select: { id: true, name: true },
    });
    const nameById = new Map(names.map((n) => [n.id, n.name]));

    return {
      from: start.toISOString(),
      to: end.toISOString(),
      revenue: totals._sum.total ?? 0,
      receipts: totals._count,
      topProducts: top.map((t) => ({
        productId: t.productId,
        name: nameById.get(t.productId),
        quantity: t._sum.quantity ?? 0,
      })),
    };
  }
}

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}
