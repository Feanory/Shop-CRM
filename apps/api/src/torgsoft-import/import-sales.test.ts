import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma, type PrismaClient } from '../generated/prisma/client.js';
import type { CostedSaleLine } from './estimate-unit-costs.js';
import { checkExternalId, importSales, loadProductCosts, saleTime } from './import-sales.js';
import type { TorgsoftCheck } from './torgsoft-checks.js';

const money = (value: string) => new Prisma.Decimal(value);

function createPrismaMock() {
  const prisma = {
    product: { findMany: vi.fn(), create: vi.fn() },
    sale: { findMany: vi.fn(), create: vi.fn() },
    // Runs the callback with the same mock, as if it were the transaction client.
    $transaction: vi.fn((callback: (tx: unknown) => unknown, _options?: unknown) => callback(prisma)),
  };
  return prisma;
}

function line(sku: string, title: string, price: string, paid: string): CostedSaleLine {
  return {
    day: '2026-09-02',
    checkNumber: 352,
    title,
    sku,
    quantity: 1,
    price: money(price),
    paid: money(paid),
    unitCost: money('120.00'),
    costSource: 'product',
  };
}

function check(checkNumber: number, day: string, lines: CostedSaleLine[]): TorgsoftCheck<CostedSaleLine> {
  let subtotal = money('0');
  let total = money('0');
  for (const item of lines) {
    subtotal = subtotal.add(item.price.mul(item.quantity));
    total = total.add(item.paid);
  }
  return { checkNumber, day, lines, subtotal, total };
}

describe('importSales', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let client: PrismaClient;

  beforeEach(() => {
    prisma = createPrismaMock();
    prisma.sale.findMany.mockResolvedValue([]);
    prisma.product.findMany.mockResolvedValue([{ id: 7, sku: '07599' }]);
    prisma.product.create.mockResolvedValue({ id: 8 });
    client = prisma as unknown as PrismaClient;
  });

  it('saves a check as an imported cash sale with prices, discount and costs, without touching stock', async () => {
    const lines = [line('07599', 'BBW Laundry Day room spray 07599 home', '300', '293')];

    const result = await importSales(client, [check(352, '2026-09-02', lines)]);

    expect(result).toEqual({ createdSales: 1, skippedSales: 0, createdProducts: 0 });
    const { data } = prisma.sale.create.mock.calls[0][0];
    expect(data).toMatchObject({
      source: 'IMPORT',
      externalId: 'torgsoft:352',
      paymentMethod: 'CASH',
      fiscalStatus: 'SKIPPED',
      createdAt: new Date('2026-09-02T10:00:00Z'),
    });
    expect(data.subtotal.toFixed(2)).toBe('300.00');
    expect(data.discount.toFixed(2)).toBe('7.00');
    expect(data.total.toFixed(2)).toBe('293.00');
    expect(data.items.create).toEqual([
      {
        productId: 7,
        quantity: 1,
        price: money('300'),
        basePrice: money('300'),
        discount: money('7'),
        unitCost: money('120.00'),
      },
    ]);
    expect(data.movements).toBeUndefined();
  });

  it('creates sold-out products as archived with zero stock, once per article', async () => {
    const soap = line('09032', 'BBW Almond Croissant 09032 hand soap', '310', '310');

    const result = await importSales(client, [check(350, '2026-09-01', [soap]), check(351, '2026-09-01', [soap])]);

    expect(result.createdProducts).toBe(1);
    expect(prisma.product.create).toHaveBeenCalledTimes(1);
    expect(prisma.product.create.mock.calls[0][0].data).toEqual({
      sku: '09032',
      name: 'Almond Croissant hand soap',
      brand: 'BBW',
      category: 'hand soap',
      retailPrice: money('310'),
      stock: 0,
      isActive: false,
    });
    expect(prisma.sale.create.mock.calls[1][0].data.items.create[0].productId).toBe(8);
  });

  it('keeps the order of checks within a day', async () => {
    const spray = line('07599', 'BBW Laundry Day room spray 07599 home', '300', '300');

    await importSales(client, [
      check(350, '2026-09-01', [spray]),
      check(351, '2026-09-01', [spray]),
      check(352, '2026-09-02', [spray]),
    ]);

    const times = prisma.sale.create.mock.calls.map((call) => call[0].data.createdAt);
    expect(times).toEqual([
      new Date('2026-09-01T10:00:00Z'),
      new Date('2026-09-01T10:01:00Z'),
      new Date('2026-09-02T10:00:00Z'),
    ]);
  });

  it('skips checks that were imported before', async () => {
    prisma.sale.findMany.mockResolvedValue([{ externalId: 'torgsoft:350' }]);
    const spray = line('07599', 'BBW Laundry Day room spray 07599 home', '300', '300');

    const result = await importSales(client, [check(350, '2026-09-01', [spray]), check(351, '2026-09-01', [spray])]);

    expect(result).toEqual({ createdSales: 1, skippedSales: 1, createdProducts: 0 });
    expect(prisma.sale.create.mock.calls[0][0].data.externalId).toBe('torgsoft:351');
  });
});

describe('loadProductCosts', () => {
  it('returns known purchase prices by article, leaving out zero prices', async () => {
    const prisma = createPrismaMock();
    prisma.product.findMany.mockResolvedValue([
      { sku: '00001', purchasePrice: money('145.00') },
      { sku: '00002', purchasePrice: money('0') },
    ]);

    const costs = await loadProductCosts(prisma as unknown as PrismaClient, ['00001', '00002', '00003']);

    expect([...costs.keys()]).toEqual(['00001']);
    expect(prisma.product.findMany).toHaveBeenCalledWith({
      where: { sku: { in: ['00001', '00002', '00003'] } },
      select: { sku: true, purchasePrice: true },
    });
  });
});

describe('saleTime', () => {
  it('is midday in Kyiv in summer and in winter time', () => {
    expect(saleTime('2026-09-01', 0).toISOString()).toBe('2026-09-01T10:00:00.000Z');
    expect(saleTime('2026-11-01', 2).toISOString()).toBe('2026-11-01T10:02:00.000Z');
  });
});

describe('checkExternalId', () => {
  it('prefixes the check number', () => {
    expect(checkExternalId(350)).toBe('torgsoft:350');
  });
});
