import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { ReportsService } from './reports.service.js';

describe('ReportsService', () => {
  const prisma = {
    $queryRaw: vi.fn(),
    sale: { aggregate: vi.fn() },
    saleItem: { groupBy: vi.fn() },
    product: { findMany: vi.fn() },
  };
  let service: ReportsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ReportsService(prisma as unknown as PrismaService);
  });

  it('lowStock: returns rows from the raw query', async () => {
    const rows = [{ id: 1, name: 'Soap', stock: 1, minStock: 3 }];
    prisma.$queryRaw.mockResolvedValue(rows);

    await expect(service.lowStock()).resolves.toEqual(rows);
  });

  it('summary: returns revenue, receipt count and named top products', async () => {
    prisma.sale.aggregate.mockResolvedValue({ _sum: { total: '350.00' }, _count: 4 });
    prisma.saleItem.groupBy.mockResolvedValue([
      { productId: 2, _sum: { quantity: 5 } },
      { productId: 1, _sum: { quantity: 2 } },
    ]);
    prisma.product.findMany.mockResolvedValue([
      { id: 1, name: 'Soap' },
      { id: 2, name: 'Cream' },
    ]);

    const summary = await service.summary('2026-11-01T00:00:00Z', '2026-11-02T00:00:00Z');

    expect(summary).toEqual({
      from: '2026-11-01T00:00:00.000Z',
      to: '2026-11-02T00:00:00.000Z',
      revenue: '350.00',
      receipts: 4,
      topProducts: [
        { productId: 2, name: 'Cream', quantity: 5 },
        { productId: 1, name: 'Soap', quantity: 2 },
      ],
    });
  });

  it('summary: revenue is 0 when there are no sales', async () => {
    prisma.sale.aggregate.mockResolvedValue({ _sum: { total: null }, _count: 0 });
    prisma.saleItem.groupBy.mockResolvedValue([]);
    prisma.product.findMany.mockResolvedValue([]);

    const summary = await service.summary();

    expect(summary.revenue).toBe(0);
    expect(summary.topProducts).toEqual([]);
  });
});
