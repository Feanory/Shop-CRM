import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { FiscalService } from '../sales/fiscal.service.js';
import { ChannelSurchargeService } from '../sales/channel-surcharge.service.js';
import { SalesService } from '../sales/sales.service.js';
import { ProductsService } from '../products/products.service.js';
import { ReportsService } from '../reports/reports.service.js';
import { SaleReturnsService } from '../sales/sale-returns.service.js';
import { ReceiptsService } from '../receipts/receipts.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { createTestPrisma, truncateAllTables } from '../test/test-database.js';
import { asReporter, createFakeReporter } from '../test/fake-reporter.js';
import { COST_KEYS, redactCost } from './cost-redaction.js';

/** Every key at any depth (plain objects and arrays; Decimal/Date are leaves). */
const collectKeys = (value: unknown, found: Set<string> = new Set()): Set<string> => {
  if (Array.isArray(value)) {
    for (const item of value) {
      collectKeys(item, found);
    }
    return found;
  }
  if (value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    for (const [key, child] of Object.entries(value)) {
      found.add(key);
      collectKeys(child, found);
    }
  }
  return found;
};

const costKeysIn = (value: unknown) => COST_KEYS.filter((key) => collectKeys(value).has(key));

describe('cost redaction on real service responses (PostgreSQL)', () => {
  let prisma: PrismaService;
  let products: ProductsService;
  let sales: SalesService;
  let productId: number;

  beforeAll(async () => {
    prisma = createTestPrisma();
    await prisma.$connect();
    const fiscal = new FiscalService({ get: () => undefined } as unknown as ConfigService);
    products = new ProductsService(prisma, new ReceiptsService(prisma));
    sales = new SalesService(prisma, fiscal, asReporter(createFakeReporter()), new ChannelSurchargeService(prisma));
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
    await truncateAllTables(prisma);
    const product = await prisma.product.create({
      data: { sku: 'SOAP-1', name: 'Soap', retailPrice: '50.00', purchasePrice: '30.00', stock: 10 },
    });
    productId = product.id;
  });

  it('sanity: the raw service responses DO contain cost keys (so the tests below prove something)', async () => {
    const list = await products.list({});
    const sale = await sales.create({ items: [{ productId, quantity: 1 }], paymentMethod: 'CASH' }, null);
    expect(costKeysIn(list)).toContain('purchasePrice');
    expect(costKeysIn(sale)).toContain('unitCost');
  });

  it('AC-9: products list has no cost keys after redactCost, other fields survive', async () => {
    const list = redactCost(await products.list({})) as {
      items: { sku: string; retailPrice: { toFixed: (n: number) => string } }[];
    };
    expect(costKeysIn(list)).toEqual([]);
    expect(list.items[0].sku).toBe('SOAP-1');
    expect(list.items[0].retailPrice.toFixed(2)).toBe('50.00');
  });

  it('AC-9: product card (get) has no cost keys after redactCost', async () => {
    const product = redactCost(await products.get(productId));
    expect(costKeysIn(product)).toEqual([]);
    expect(JSON.stringify(product)).toContain('SOAP-1');
  });

  it('AC-11: product movements (after a sale) have no cost keys after redactCost', async () => {
    await sales.create({ items: [{ productId, quantity: 2 }], paymentMethod: 'CASH' }, null);
    const movements = await products.movements(productId);
    expect(costKeysIn(movements)).toContain('unitCost');

    const redacted = redactCost(movements) as { type: string; quantity: number }[];
    expect(costKeysIn(redacted)).toEqual([]);
    expect(redacted[0]).toMatchObject({ type: 'SALE', quantity: -2 });
  });

  it('AC-14: POST /sales result (items, nested product) has no cost keys after redactCost', async () => {
    const sale = await sales.create({ items: [{ productId, quantity: 2 }], paymentMethod: 'CASH' }, null);
    const redacted = redactCost(sale) as { id: number; total: unknown; items: { quantity: number }[] };
    expect(costKeysIn(redacted)).toEqual([]);
    expect(redacted.id).toBe(sale.id);
    expect(redacted.items[0].quantity).toBe(2);
    expect(String(redacted.total)).toBe('100');
  });
  describe('reports ($queryRaw rows) and sale detail with returns', () => {
    const from = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const to = new Date(Date.now() + 24 * 3600 * 1000).toISOString();

    const makeSaleWithReturn = async () => {
      const sale = await sales.create({ items: [{ productId, quantity: 3 }], paymentMethod: 'CASH' }, null);
      const saleItem = await prisma.saleItem.findFirstOrThrow({ where: { saleId: sale.id } });
      const fiscalizeReturn = vi.fn().mockResolvedValue({ status: 'SKIPPED', fiscalId: null });
      const returns = new SaleReturnsService(
        prisma,
        { fiscalizeReturn } as unknown as FiscalService,
        asReporter(createFakeReporter()),
      );
      await returns.create(sale.id, { items: [{ saleItemId: saleItem.id, quantity: 1 }] }, null);
      return sale;
    };

    it('AC-15: salesByDay rows carry cost/profit raw, and none after redactCost; revenue stays', async () => {
      await makeSaleWithReturn();
      const reports = new ReportsService(prisma);
      const rows = (await reports.salesByDay(from, to)) as Record<string, unknown>[];
      expect(rows.length).toBeGreaterThan(0);
      expect(Object.keys(rows[0])).toEqual(expect.arrayContaining(['cost', 'profit']));

      const redacted = redactCost(rows) as Record<string, unknown>[];
      expect(costKeysIn(redacted)).toEqual([]);
      expect(Object.keys(redacted[0])).toEqual(expect.arrayContaining(['day', 'receipts', 'discount', 'revenue']));
    });

    it('AC-15: salesByGroup (brand and category) rows have no cost keys after redactCost; revenue stays', async () => {
      await makeSaleWithReturn();
      const reports = new ReportsService(prisma);
      for (const groupBy of ['brand', 'category'] as const) {
        const rows = (await reports.salesByGroup(groupBy, from, to)) as Record<string, unknown>[];
        expect(rows.length).toBeGreaterThan(0);
        expect(Object.keys(rows[0])).toEqual(expect.arrayContaining(['cost', 'profit']));

        const redacted = redactCost(rows) as Record<string, unknown>[];
        expect(costKeysIn(redacted)).toEqual([]);
        expect(Object.keys(redacted[0])).toEqual(expect.arrayContaining(['group', 'quantity', 'revenue']));
      }
    });

    it('AC-16: GET sale detail with a return has no cost keys (view never exposes unitCost) after redactCost; prices and return survive', async () => {
      const created = await makeSaleWithReturn();
      const detail = await sales.get(created.id);
      const redacted = redactCost(detail);
      expect(costKeysIn(redacted)).toEqual([]);
      const text = JSON.stringify(redacted);
      expect(text).toContain('SOAP-1');
      expect(text).toContain('returns');
      expect((redacted as { returns: unknown[] }).returns).toHaveLength(1);
    });

    it('AC-15/AC-16: the owner (no redaction) keeps cost keys in reports and sale detail is unchanged by redactCost', async () => {
      const created = await makeSaleWithReturn();
      const reports = new ReportsService(prisma);
      expect(costKeysIn(await reports.salesByDay(from, to))).toEqual(expect.arrayContaining(['cost', 'profit']));
      const detail = await sales.get(created.id);
      expect(redactCost(detail)).toEqual(detail);
    });
  });
});
