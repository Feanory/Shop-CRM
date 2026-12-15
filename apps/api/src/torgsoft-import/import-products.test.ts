import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma, type PrismaClient } from '../generated/prisma/client.js';
import { importProducts } from './import-products.js';
import type { ImportedProduct } from './torgsoft-row.js';

function createPrismaMock() {
  const prisma = {
    product: {
      findMany: vi.fn(),
      create: vi.fn(),
    },
    // Runs the callback with the same mock, as if it were the transaction client.
    $transaction: vi.fn((callback: (tx: unknown) => unknown, _options?: unknown) => callback(prisma)),
  };
  return prisma;
}

function product(overrides: Partial<ImportedProduct> = {}): ImportedProduct {
  return {
    sku: '07207',
    name: 'A Thousand Wishes lotion',
    brand: 'BBW',
    category: 'lotion',
    barcode: '667559286066',
    retailPrice: new Prisma.Decimal('490'),
    purchasePrice: new Prisma.Decimal('256.40'),
    stock: 5,
    ...overrides,
  };
}

describe('importProducts', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let client: PrismaClient;

  beforeEach(() => {
    prisma = createPrismaMock();
    prisma.product.findMany.mockResolvedValue([]);
    client = prisma as unknown as PrismaClient;
  });

  it('AC-22: creates the product with a RECEIPT movement for its stock and the stored note "Імпорт залишків з Торгсофт"', async () => {
    const result = await importProducts(client, [product()]);

    expect(result).toEqual({ created: 1, skipped: [] });
    const data = prisma.product.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ sku: '07207', brand: 'BBW', category: 'lotion', stock: 5 });
    expect(data.movements.create).toEqual({
      type: 'RECEIPT',
      quantity: 5,
      unitCost: new Prisma.Decimal('256.40'),
      note: 'Імпорт залишків з Торгсофт',
    });
  });

  it('does not write a movement when there is no stock', async () => {
    await importProducts(client, [product({ stock: 0 })]);

    expect(prisma.product.create.mock.calls[0][0].data.movements).toBeUndefined();
  });

  it('runs all inserts in one transaction with a long timeout', async () => {
    await importProducts(client, [product(), product({ sku: '07208', barcode: null })]);

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.$transaction.mock.calls[0][1]).toEqual({ timeout: 300000 });
    expect(prisma.product.create).toHaveBeenCalledTimes(2);
  });

  it('skips products whose article or barcode already exists', async () => {
    prisma.product.findMany.mockResolvedValue([
      { sku: '07207', barcode: null },
      { sku: '99999', barcode: '111' },
    ]);

    const result = await importProducts(client, [
      product(),
      product({ sku: '07208', barcode: '111' }),
      product({ sku: '07209', barcode: '222' }),
    ]);

    expect(result).toEqual({
      created: 1,
      skipped: [
        { sku: '07207', reason: 'article already exists' },
        { sku: '07208', reason: 'barcode 111 already exists' },
      ],
    });
    expect(prisma.product.create.mock.calls[0][0].data.sku).toBe('07209');
  });

  it('refuses a file with a repeated article', async () => {
    await expect(importProducts(client, [product(), product()])).rejects.toThrow('Article 07207 appears twice');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
