import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { ReportsService } from './reports.service.js';

describe('ReportsService', () => {
  const prisma = {
    $queryRaw: vi.fn(),
    sale: { aggregate: vi.fn() },
    saleReturn: { aggregate: vi.fn() },
    saleItem: { groupBy: vi.fn(), findMany: vi.fn() },
    product: { findMany: vi.fn() },
    stockMovement: { findMany: vi.fn() },
  };

  /** SQL text of the n-th raw query, with parameters as $1, $2... */
  function rawSql(call = 0): string {
    const [strings] = prisma.$queryRaw.mock.calls[call] as [TemplateStringsArray, ...unknown[]];
    return strings.join('$');
  }

  /** Parameters of the n-th raw query. Prisma.raw fragments are passed as Sql objects. */
  function rawParams(call = 0): unknown[] {
    return (prisma.$queryRaw.mock.calls[call] as unknown[]).slice(1);
  }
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

  it('summary: revenue is sales minus returns, with returns total, sale count and named net top products', async () => {
    prisma.sale.aggregate.mockResolvedValue({ _sum: { total: new Prisma.Decimal('350.00') }, _count: 4 });
    prisma.saleReturn.aggregate.mockResolvedValue({ _sum: { total: new Prisma.Decimal('50.50') } });
    // One raw query: sold minus returned per product, > 0 only, top 10.
    prisma.$queryRaw.mockResolvedValue([
      { productId: 2, quantity: 5 },
      { productId: 1, quantity: 2 },
    ]);
    prisma.product.findMany.mockResolvedValue([
      { id: 1, name: 'Soap' },
      { id: 2, name: 'Cream' },
    ]);

    const summary = await service.summary('2026-11-01T00:00:00Z', '2026-11-02T00:00:00Z');

    expect(summary).toEqual({
      from: '2026-11-01T00:00:00.000Z',
      to: '2026-11-02T00:00:00.000Z',
      revenue: '299.50',
      returns: '50.50',
      receipts: 4,
      topProducts: [
        { productId: 2, name: 'Cream', quantity: 5 },
        { productId: 1, name: 'Soap', quantity: 2 },
      ],
    });
  });

  it('salesByDay: groups sales by local day within the period, with cost and profit', async () => {
    prisma.$queryRaw.mockResolvedValue([
      { day: '2026-11-01', receipts: 2, revenue: '100.00', cost: '60.00', profit: '40.00' },
    ]);

    await expect(service.salesByDay('2026-11-01T00:00:00Z', '2026-11-02T00:00:00Z')).resolves.toHaveLength(1);
    expect(rawSql()).toContain('GROUP BY day');
    expect(rawSql()).toContain('SUM(s.discount) AS discount');
    expect(rawSql()).toContain('SUM("unitCost" * quantity) AS cost');
    expect(rawSql()).toContain('SUM(s.total - c.cost) AS profit');
    expect(rawParams()).toEqual(['Europe/Kyiv', new Date('2026-11-01T00:00:00Z'), new Date('2026-11-02T00:00:00Z')]);
  });

  it('salesByGroup: groups by the whitelisted column', async () => {
    prisma.$queryRaw.mockResolvedValue([]);

    await service.salesByGroup('category', '2026-11-01T00:00:00Z', '2026-11-02T00:00:00Z');
    await service.salesByGroup(undefined);

    expect(Prisma.sql`${rawParams(0)[0] as Prisma.Sql}`.sql).toBe('p."category"');
    expect(Prisma.sql`${rawParams(1)[0] as Prisma.Sql}`.sql).toBe('p."brand"');
    // Each line stores its whole discount, so revenue needs no proportional split.
    expect(rawSql()).toContain('SUM(si.price * si.quantity - si.discount) AS revenue');
    expect(rawSql()).toContain('SUM(si.discount) AS discount');
    expect(rawSql()).toContain('SUM(si."unitCost" * si.quantity) AS cost');
  });

  it('discountedLines: only discounted lines of the period, newest first', async () => {
    prisma.saleItem.findMany.mockResolvedValue([]);

    await service.discountedLines('2026-11-01T00:00:00Z', '2026-11-02T00:00:00Z');

    const query = prisma.saleItem.findMany.mock.calls[0][0];
    expect(query.where).toEqual({
      discount: { gt: 0 },
      sale: { createdAt: { gte: new Date('2026-11-01T00:00:00Z'), lte: new Date('2026-11-02T00:00:00Z') } },
    });
    expect(query.select.sale.select).toEqual({ id: true, createdAt: true });
    expect(query.select.product.select.name).toBe(true);
    expect(query.orderBy[0]).toEqual({ sale: { createdAt: 'desc' } });
    expect(query.take).toBe(500);
  });

  it('stockValue: sums only active products in stock', async () => {
    prisma.$queryRaw.mockResolvedValue([]);

    await service.stockValue('brand');

    expect(rawSql()).toContain('"isActive" = true AND stock > 0');
    expect(Prisma.sql`${rawParams()[0] as Prisma.Sql}`.sql).toBe('"brand"');
  });

  it('movements: filters by period and optional type, with product info', async () => {
    prisma.stockMovement.findMany.mockResolvedValue([]);

    await service.movements('2026-11-01T00:00:00Z', '2026-11-02T00:00:00Z', 'WRITE_OFF');
    await service.movements('2026-11-01T00:00:00Z', '2026-11-02T00:00:00Z');

    const withType = prisma.stockMovement.findMany.mock.calls[0][0];
    expect(withType.where).toEqual({
      createdAt: { gte: new Date('2026-11-01T00:00:00Z'), lte: new Date('2026-11-02T00:00:00Z') },
      type: 'WRITE_OFF',
    });
    expect(withType.include.product.select.name).toBe(true);
    expect(prisma.stockMovement.findMany.mock.calls[1][0].where.type).toBeUndefined();
  });

  it('deadStock: looks for no sales since N days ago, imported ones included', async () => {
    prisma.$queryRaw.mockResolvedValue([]);

    await service.deadStock(30, new Date('2026-11-30T00:00:00Z'));

    expect(rawSql()).toContain('NOT EXISTS');
    expect(rawSql()).toContain('FROM "SaleItem" si JOIN "Sale" s');
    expect(rawSql()).not.toContain('StockMovement');
    expect(rawParams()).toEqual([new Date('2026-10-31T00:00:00Z'), 500]);
  });

  it('summary: revenue and returns are "0.00" strings when there are no sales and no returns', async () => {
    prisma.sale.aggregate.mockResolvedValue({ _sum: { total: null }, _count: 0 });
    prisma.saleReturn.aggregate.mockResolvedValue({ _sum: { total: null } });
    prisma.$queryRaw.mockResolvedValue([]);
    prisma.product.findMany.mockResolvedValue([]);

    const summary = await service.summary();

    expect(summary.revenue).toBe('0.00');
    expect(summary.returns).toBe('0.00');
    expect(summary.topProducts).toEqual([]);
  });
});
