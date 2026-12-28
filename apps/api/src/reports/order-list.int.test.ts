import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { OrderList } from '@crm/shared';
import type { PrismaService } from '../prisma/prisma.service.js';
import { createTestPrisma, truncateAllTables } from '../test/test-database.js';
import { OrderListService } from './order-list.service.js';

const NOW = new Date('2026-12-03T12:00:00.000Z');
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const daysAgo = (days: number) => new Date(NOW.getTime() - days * DAY);

describe('OrderListService (PostgreSQL)', () => {
  let prisma: PrismaService;
  let service: OrderListService;
  let counter = 0;

  interface ProductOptions {
    name?: string;
    brand?: string | null;
    stock?: number;
    minStock?: number;
    purchasePrice?: string;
    isActive?: boolean;
  }

  const createProduct = (options: ProductOptions = {}) => {
    counter += 1;
    return prisma.product.create({
      data: {
        sku: `SKU-${counter}`,
        name: options.name ?? `Товар ${counter}`,
        brand: options.brand === undefined ? null : options.brand,
        retailPrice: '200.00',
        purchasePrice: options.purchasePrice ?? '120.00',
        stock: options.stock ?? 0,
        minStock: options.minStock ?? 0,
        isActive: options.isActive ?? true,
      },
    });
  };

  const createSale = (createdAt: Date, productId: number, quantity: number) =>
    prisma.sale.create({
      data: {
        source: 'POS',
        subtotal: '0.00',
        discount: '0.00',
        total: '0.00',
        paymentMethod: 'CASH',
        createdAt,
        items: {
          create: [{ productId, quantity, price: '200.00', basePrice: '200.00', unitCost: '120.00', discount: '0.00' }],
        },
      },
      include: { items: true },
    });

  const createReturn = (saleId: number, saleItemId: number, quantity: number, createdAt: Date) =>
    prisma.saleReturn.create({
      data: {
        saleId,
        total: '0.00',
        paymentMethod: 'CASH',
        createdAt,
        items: { create: [{ saleItemId, quantity, amount: '0.00', unitCost: '120.00' }] },
      },
    });

  const names = (list: OrderList) => list.items.map((item) => item.name);

  beforeAll(async () => {
    prisma = createTestPrisma();
    await prisma.$connect();
    service = new OrderListService(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await truncateAllTables(prisma);
  });

  it('AC-3: sold 30, stock 4, min 0 -> order 10 with the contract fields and money as strings', async () => {
    const mousse = await createProduct({ name: 'Мус для волосся', brand: 'Kallos', stock: 4 });
    await createSale(daysAgo(1), mousse.id, 30);

    const list = await service.orderList(undefined, undefined, NOW);

    expect(list).toEqual({
      days: 14,
      brand: null,
      items: [
        {
          productId: mousse.id,
          sku: mousse.sku,
          name: 'Мус для волосся',
          brand: 'Kallos',
          stock: 4,
          sold: 30,
          order: 10,
          sum: '1200.00',
        },
      ],
      total: '1200.00',
    });
  });

  it('AC-4: min stock 20 raises the order to 16', async () => {
    const product = await createProduct({ stock: 4, minStock: 20 });
    await createSale(daysAgo(1), product.id, 30);

    const list = await service.orderList(14, undefined, NOW);

    expect(list.items.map((item) => item.order)).toEqual([16]);
  });

  it('AC-7: negative stock -2 gives order 16', async () => {
    const product = await createProduct({ stock: -2 });
    await createSale(daysAgo(1), product.id, 30);

    const list = await service.orderList(14, undefined, NOW);

    expect(list.items.map((item) => item.order)).toEqual([16]);
  });

  it('AC-8: sold 30, stock 14 -> the product is not in the list', async () => {
    const product = await createProduct({ stock: 14 });
    await createSale(daysAgo(1), product.id, 30);

    const list = await service.orderList(14, undefined, NOW);

    expect(list.items).toEqual([]);
    expect(list.total).toBeNull();
  });

  it('AC-9: sold 32 and returned 2 shows sold 30 and order 10', async () => {
    const product = await createProduct({ stock: 4 });
    const sale = await createSale(daysAgo(3), product.id, 32);
    await createReturn(sale.id, sale.items[0].id, 2, daysAgo(2));

    const list = await service.orderList(14, undefined, NOW);

    expect(list.items).toHaveLength(1);
    expect(list.items[0].sold).toBe(30);
    expect(list.items[0].order).toBe(10);
  });

  it('AC-9 edge: more returns than sales gives sold 0, and min stock alone drives the order', async () => {
    const product = await createProduct({ stock: 1, minStock: 3 });
    const sale = await createSale(daysAgo(40), product.id, 5);
    await createReturn(sale.id, sale.items[0].id, 2, daysAgo(2));

    const list = await service.orderList(14, undefined, NOW);

    expect(list.items).toHaveLength(1);
    expect(list.items[0].sold).toBe(0);
    expect(list.items[0].order).toBe(2);
  });

  it('AC-9 edge: a return is counted by the date of the return, not the date of the sale', async () => {
    const product = await createProduct({ stock: 0 });
    const sale = await createSale(daysAgo(2), product.id, 30);
    await createReturn(sale.id, sale.items[0].id, 10, daysAgo(35));

    const list = await service.orderList(14, undefined, NOW);

    expect(list.items[0].sold).toBe(30);
  });

  it('AC-10: an archived product with stock 0 and 30 sales is not in the list', async () => {
    const archived = await createProduct({ name: 'Архівний', stock: 0, isActive: false });
    await createSale(daysAgo(1), archived.id, 30);

    const list = await service.orderList(14, undefined, NOW);

    expect(list.items).toEqual([]);
  });

  it('AC-11: a single sale 31 days ago does not put the product in the list', async () => {
    const product = await createProduct({ stock: 0 });
    await createSale(daysAgo(31), product.id, 5);

    const list = await service.orderList(14, undefined, NOW);

    expect(list.items).toEqual([]);
  });

  it('AC-11 edge: a sale 29 days ago is counted', async () => {
    const product = await createProduct({ stock: 0 });
    await createSale(daysAgo(29), product.id, 30);

    const list = await service.orderList(14, undefined, NOW);

    expect(list.items.map((item) => item.sold)).toEqual([30]);
  });

  it('AC-12: items are ordered by brand, then name; products without a brand come last', async () => {
    const make = async (name: string, brand: string | null) => {
      const product = await createProduct({ name, brand, stock: 0 });
      await createSale(daysAgo(1), product.id, 30);
    };
    await make('Яблуко', null);
    await make('Бета', 'Kallos');
    await make('Альфа', 'Kallos');
    await make('Гамма', 'Alterra');
    await make('Без бренду А', null);

    const list = await service.orderList(14, undefined, NOW);

    expect(names(list)).toEqual(['Гамма', 'Альфа', 'Бета', 'Без бренду А', 'Яблуко']);
  });

  it('AC-12: sum is order x purchase price; a zero price gives sum null and stays out of the total', async () => {
    const priced = await createProduct({ name: 'З ціною', brand: 'A', stock: 0, purchasePrice: '120.00' });
    const free = await createProduct({ name: 'Без ціни', brand: 'B', stock: 0, purchasePrice: '0.00' });
    await createSale(daysAgo(1), priced.id, 30);
    await createSale(daysAgo(1), free.id, 30);

    const list = await service.orderList(14, undefined, NOW);

    expect(list.items.map((item) => item.sum)).toEqual(['1680.00', null]);
    expect(list.total).toBe('1680.00');
  });

  it('AC-12: when every price is 0 the total is null', async () => {
    const free = await createProduct({ stock: 0, purchasePrice: '0.00' });
    await createSale(daysAgo(1), free.id, 30);

    const list = await service.orderList(14, undefined, NOW);

    expect(list.items).toHaveLength(1);
    expect(list.items[0].sum).toBeNull();
    expect(list.total).toBeNull();
  });

  it('AC-17: 7 days gives order 3 and echoes days', async () => {
    const product = await createProduct({ stock: 4 });
    await createSale(daysAgo(1), product.id, 30);

    const list = await service.orderList(7, undefined, NOW);

    expect(list.days).toBe(7);
    expect(list.items.map((item) => item.order)).toEqual([3]);
  });

  it('AC-19: the brand filter is case-insensitive and exact', async () => {
    const kallos = await createProduct({ name: 'Мус', brand: 'Kallos', stock: 0 });
    const other = await createProduct({ name: 'Крем', brand: 'Alterra', stock: 0 });
    const partial = await createProduct({ name: 'Гель', brand: 'Kallos Pro', stock: 0 });
    for (const product of [kallos, other, partial]) {
      await createSale(daysAgo(1), product.id, 30);
    }

    const list = await service.orderList(14, 'kallos', NOW);

    expect(names(list)).toEqual(['Мус']);
    expect(list.total).toBe('1680.00');
  });

  describe('brand filter treats LIKE characters literally', () => {
    const stockedBrands = async (brands: string[], filter: string) => {
      for (const brand of brands) {
        const product = await createProduct({ name: `P ${brand}`, brand, stock: 0 });
        await createSale(daysAgo(1), product.id, 30);
      }
      return names(await service.orderList(14, filter, NOW));
    };

    it('AC-19: "100% pure" does not match "100 X Pure"', async () => {
      expect(await stockedBrands(['100% pure', '100 X Pure'], '100% pure')).toEqual(['P 100% pure']);
    });

    it('AC-19: "a_b" does not match "AXB"', async () => {
      expect(await stockedBrands(['a_b', 'AXB'], 'a_b')).toEqual(['P a_b']);
    });

    it('AC-19: a brand with a backslash matches only itself', async () => {
      expect(await stockedBrands(['Back\\slash', 'BackXslash', 'Back\\\\slash'], 'Back\\slash')).toEqual([
        'P Back\\slash',
      ]);
    });

    it('AC-19: wildcard brands are still case-insensitive', async () => {
      expect(await stockedBrands(['100% Pure', 'a_B'], '100% PURE')).toEqual(['P 100% Pure']);
    });
  });
});
