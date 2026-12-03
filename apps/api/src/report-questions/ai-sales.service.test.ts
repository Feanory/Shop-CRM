import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { AiSalesService } from './ai-sales.service.js';

describe('AiSalesService', () => {
  const prisma = { $queryRaw: vi.fn() };
  let service: AiSalesService;

  /** SQL text of the n-th raw query, with parameters as $1, $2... */
  const rawSql = (call = 0) => {
    const [strings] = prisma.$queryRaw.mock.calls[call] as [TemplateStringsArray, ...unknown[]];
    return strings.join('$');
  };
  const allSql = () => prisma.$queryRaw.mock.calls.map((_, index) => rawSql(index)).join('\n');
  const allParams = () => prisma.$queryRaw.mock.calls.flatMap((call) => (call as unknown[]).slice(1));

  beforeEach(() => {
    vi.clearAllMocks();
    service = new AiSalesService(prisma as unknown as PrismaService);
  });

  describe('productSales', () => {
    const rawRow = {
      productId: 4,
      name: 'Мус Kallos',
      sku: 'K-1',
      brand: 'Kallos',
      quantity: 7,
      revenue: new Prisma.Decimal('1400.00'),
      cost: new Prisma.Decimal('777.77'),
      profit: new Prisma.Decimal('622.23'),
      total: 1,
    };

    it('returns only the allowed fields, with revenue as a money string', async () => {
      prisma.$queryRaw.mockResolvedValue([rawRow]);

      const result = await service.productSales({ from: '2026-12-02', to: '2026-12-02' });

      expect(result.rows).toEqual([
        { name: 'Мус Kallos', sku: 'K-1', brand: 'Kallos', quantity: 7, revenue: '1400.00' },
      ]);
      expect(typeof result.total).toBe('number');
    });

    it('never reads purchase prices or unit costs', async () => {
      prisma.$queryRaw.mockResolvedValue([]);

      await service.productSales({ from: '2026-12-02', to: '2026-12-02' });

      expect(allSql()).not.toMatch(/purchasePrice|unitCost/);
    });

    it('orders by quantity, largest first', async () => {
      prisma.$queryRaw.mockResolvedValue([]);

      await service.productSales({ from: '2026-12-02', to: '2026-12-02' });

      expect(allSql()).toMatch(/ORDER BY[^;]*quantity\s+DESC/i);
    });

    it('passes the Kyiv day bounds and the query as parameters, not in the SQL text', async () => {
      prisma.$queryRaw.mockResolvedValue([]);

      await service.productSales({ from: '2026-12-02', to: '2026-12-02', query: "x'; DROP TABLE" });

      const params = allParams();
      expect(params).toContainEqual(new Date('2026-12-01T22:00:00.000Z'));
      expect(params.some((param) => typeof param === 'string' && param.includes("x'; DROP TABLE"))).toBe(true);
      expect(allSql()).not.toContain('DROP TABLE');
    });
  });

  describe('deadStock', () => {
    const now = new Date('2026-12-03T12:00:00.000Z');
    const rawRow = {
      id: 9,
      name: 'Крем',
      sku: 'C-1',
      brand: null,
      category: 'Крем',
      stock: 12,
      costValue: new Prisma.Decimal('999.00'),
      lastSaleAt: new Date('2026-12-02T22:30:00.000Z'),
      total: 1,
    };

    it('returns only the allowed fields, with lastSaleAt as a Kyiv date', async () => {
      prisma.$queryRaw.mockResolvedValue([rawRow]);

      const result = await service.deadStock({ days: 60 }, now);

      expect(result.rows).toEqual([
        { name: 'Крем', sku: 'C-1', brand: null, stock: 12, lastSaleAt: '2026-12-03' },
      ]);
    });

    it('gives lastSaleAt null for a product that was never sold', async () => {
      prisma.$queryRaw.mockResolvedValue([{ ...rawRow, lastSaleAt: null }]);

      const result = await service.deadStock({ days: 60 }, now);

      expect(result.rows[0].lastSaleAt).toBeNull();
    });

    it('orders by stock, not by cost value, and never reads purchase prices', async () => {
      prisma.$queryRaw.mockResolvedValue([]);

      await service.deadStock({ days: 60 }, now);

      expect(allSql()).toMatch(/ORDER BY[^;]*stock\s+DESC/i);
      expect(allSql()).not.toMatch(/purchasePrice|unitCost|costValue/);
    });

    it('uses the given days and now for the cutoff', async () => {
      prisma.$queryRaw.mockResolvedValue([]);

      await service.deadStock({ days: 30 }, now);

      expect(allParams()).toContainEqual(new Date('2026-11-03T12:00:00.000Z'));
    });
  });
});
