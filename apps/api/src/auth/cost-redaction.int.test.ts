import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { FiscalService } from '../sales/fiscal.service.js';
import { SalesService } from '../sales/sales.service.js';
import { ProductsService } from '../products/products.service.js';
import { ReceiptsService } from '../receipts/receipts.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { createTestPrisma, truncateAllTables } from '../test/test-database.js';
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
    sales = new SalesService(prisma, fiscal);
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
    const list = redactCost(await products.list({})) as { items: { sku: string; retailPrice: { toFixed: (n: number) => string } }[] };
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
});
