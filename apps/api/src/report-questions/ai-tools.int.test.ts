import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { createTestPrisma, truncateAllTables } from '../test/test-database.js';
import { asReporter, createFakeReporter } from '../test/fake-reporter.js';
import { OrderListService } from '../reports/order-list.service.js';
import { ReportsService } from '../reports/reports.service.js';
import { ProductsService } from '../products/products.service.js';
import type { ReceiptsService } from '../receipts/receipts.service.js';
import { AiSalesService } from './ai-sales.service.js';
import { AiToolsService } from './ai-tools.js';

const NOW = new Date('2026-12-03T12:00:00.000Z');
const DAY = 24 * 60 * 60 * 1000;

// Kyiv is UTC+2 in December.
const DEC_2_2330_KYIV = new Date('2026-12-02T21:30:00.000Z');
const DEC_3_0030_KYIV = new Date('2026-12-02T22:30:00.000Z');

const SECRETS = {
  purchasePrice: '777.77',
  unitCost: '666.66',
  customerName: 'Клієнтка Секретна',
  customerPhone: '+380991112233',
  customerNote: 'Нотатка про клієнтку',
  sellerName: 'Продавець Секретний',
  sellerLogin: 'secret.seller',
  supplierName: 'Постачальник Таємний',
  movementNote: 'Примітка до руху Таємна',
  receiptNote: 'Примітка до приходу Таємна',
  returnComment: 'Коментар повернення Таємний',
};

describe('AiToolsService (PostgreSQL)', () => {
  let prisma: PrismaService;
  let service: AiToolsService;
  let counter = 0;

  const createProduct = (
    options: {
      name?: string;
      brand?: string | null;
      category?: string | null;
      stock?: number;
      minStock?: number;
      purchasePrice?: string;
      retailPrice?: string;
      isActive?: boolean;
    } = {},
  ) => {
    counter += 1;
    return prisma.product.create({
      data: {
        sku: `SKU-${counter}`,
        name: options.name ?? `Товар ${counter}`,
        brand: options.brand === undefined ? null : options.brand,
        category: options.category === undefined ? null : options.category,
        retailPrice: options.retailPrice ?? '200.00',
        purchasePrice: options.purchasePrice ?? '120.00',
        stock: options.stock ?? 0,
        minStock: options.minStock ?? 0,
        isActive: options.isActive ?? true,
      },
    });
  };

  const createSale = (
    createdAt: Date,
    productId: number,
    quantity: number,
    total: string,
    extra: { customerId?: number; userId?: number; unitCost?: string } = {},
  ) =>
    prisma.sale.create({
      data: {
        source: 'POS',
        subtotal: total,
        discount: '0.00',
        total,
        paymentMethod: 'CASH',
        createdAt,
        customerId: extra.customerId,
        userId: extra.userId,
        items: {
          create: [
            {
              productId,
              quantity,
              price: (Number(total) / quantity).toFixed(2),
              basePrice: (Number(total) / quantity).toFixed(2),
              unitCost: extra.unitCost ?? '120.00',
              discount: '0.00',
            },
          ],
        },
      },
      include: { items: true },
    });

  const run = async (name: string, args: unknown) => {
    const outcome = await service.run(name, args, NOW);
    if (!outcome.ok) {
      throw new Error(`tool ${name} failed: ${outcome.error}`);
    }
    return outcome;
  };

  beforeAll(async () => {
    prisma = createTestPrisma();
    await prisma.$connect();
    service = new AiToolsService(
      new OrderListService(prisma),
      new ReportsService(prisma),
      new ProductsService(prisma, {} as ReceiptsService),
      new AiSalesService(prisma),
      asReporter(createFakeReporter()),
    );
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await truncateAllTables(prisma);
    counter = 0;
  });

  describe('AC-32: days are Kyiv days', () => {
    const seedTwoSales = async () => {
      const product = await createProduct({ name: 'Мус', brand: 'Kallos', category: 'Волосся', stock: 50 });
      await createSale(DEC_2_2330_KYIV, product.id, 1, '500.00');
      await createSale(DEC_3_0030_KYIV, product.id, 1, '300.00');
    };

    it('AC-32: sales_summary for 2026-12-02 gives revenue 500.00', async () => {
      await seedTwoSales();

      const outcome = await run('sales_summary', { from: '2026-12-02', to: '2026-12-02' });

      expect(outcome.result.rows).toEqual([{ revenue: '500.00', returns: '0.00', receipts: 1 }]);
    });

    it('AC-32: sales_summary for 2026-12-03 gives revenue 300.00', async () => {
      await seedTwoSales();

      const outcome = await run('sales_summary', { from: '2026-12-03', to: '2026-12-03' });

      expect(outcome.result.rows).toEqual([{ revenue: '300.00', returns: '0.00', receipts: 1 }]);
    });

    it('AC-32: both days together are included inclusively', async () => {
      await seedTwoSales();

      const outcome = await run('sales_summary', { from: '2026-12-02', to: '2026-12-03' });

      expect(outcome.result.rows).toEqual([{ revenue: '800.00', returns: '0.00', receipts: 2 }]);
    });

    it('AC-32: sales_by_day splits the two sales into Kyiv days', async () => {
      await seedTwoSales();

      const outcome = await run('sales_by_day', { from: '2026-12-02', to: '2026-12-03' });

      expect(outcome.result.rows).toEqual([
        { day: '2026-12-02', receipts: 1, discount: '0.00', revenue: '500.00' },
        { day: '2026-12-03', receipts: 1, discount: '0.00', revenue: '300.00' },
      ]);
    });

    it('AC-32: product_sales for 2026-12-02 counts only the 23:30 sale', async () => {
      await seedTwoSales();

      const outcome = await run('product_sales', { from: '2026-12-02', to: '2026-12-02' });

      expect(outcome.result).toEqual({
        total: 1,
        rows: [{ name: 'Мус', sku: 'SKU-1', brand: 'Kallos', quantity: 1, revenue: '500.00' }],
      });
    });

    it('AC-32: sales_by_group for 2026-12-02 counts only the 23:30 sale', async () => {
      await seedTwoSales();

      const outcome = await run('sales_by_group', { from: '2026-12-02', to: '2026-12-02', groupBy: 'brand' });

      expect(outcome.result.rows).toEqual([{ group: 'Kallos', quantity: 1, discount: '0.00', revenue: '500.00' }]);
    });
  });

  describe('product_sales', () => {
    it('orders by quantity, largest first, subtracts returns, and filters by query', async () => {
      const few = await createProduct({ name: 'Мало', brand: 'A' });
      const many = await createProduct({ name: 'Багато', brand: 'B' });
      await createSale(DEC_2_2330_KYIV, few.id, 1, '100.00');
      const bigSale = await createSale(DEC_2_2330_KYIV, many.id, 5, '500.00');

      const all = await run('product_sales', { from: '2026-12-02', to: '2026-12-02' });
      expect(all.result.rows.map((row) => row.name)).toEqual(['Багато', 'Мало']);

      await prisma.saleReturn.create({
        data: {
          saleId: bigSale.id,
          total: '400.00',
          paymentMethod: 'CASH',
          createdAt: DEC_2_2330_KYIV,
          items: { create: [{ saleItemId: bigSale.items[0].id, quantity: 4, amount: '400.00', unitCost: '120.00' }] },
        },
      });
      const afterReturn = await run('product_sales', { from: '2026-12-02', to: '2026-12-02' });
      expect(afterReturn.result.rows.map((row) => [row.name, row.quantity, row.revenue])).toEqual([
        ['Мало', 1, '100.00'],
        ['Багато', 1, '100.00'],
      ]);

      const filtered = await run('product_sales', { from: '2026-12-02', to: '2026-12-02', query: 'мало' });
      expect(filtered.result.rows.map((row) => row.name)).toEqual(['Мало']);
    });

    it('caps rows at 100 and keeps the real total', async () => {
      for (let index = 0; index < 105; index += 1) {
        const product = await createProduct();
        await createSale(DEC_2_2330_KYIV, product.id, 1, '10.00');
      }

      const outcome = await run('product_sales', { from: '2026-12-02', to: '2026-12-02' });

      expect(outcome.result.rows).toHaveLength(100);
      expect(outcome.result.total).toBe(105);
    });
  });

  describe('dead_stock', () => {
    it('lists active products in stock with no sale within the days, largest stock first, not by cost', async () => {
      const cheapBig = await createProduct({ name: 'Дешевий великий', stock: 50, purchasePrice: '1.00' });
      await createProduct({ name: 'Дорогий малий', stock: 5, purchasePrice: '1000.00', brand: 'Brand' });
      const sold = await createProduct({ name: 'Продається', stock: 99 });
      await createProduct({ name: 'Немає залишку', stock: 0 });
      await createProduct({ name: 'Архівний', stock: 70, isActive: false });
      await createSale(new Date(NOW.getTime() - 10 * DAY), sold.id, 1, '200.00');
      // Old sale: last sale 100 days ago, but it is in Kyiv on 2026-08-25 at 00:30 (UTC 2026-08-24T21:30Z, UTC+3).
      await createSale(new Date('2026-08-24T21:30:00.000Z'), cheapBig.id, 1, '10.00');

      const outcome = await run('dead_stock', {});

      expect(outcome.result).toEqual({
        total: 2,
        rows: [
          { name: 'Дешевий великий', sku: 'SKU-1', brand: null, stock: 50, lastSaleAt: '2026-08-25' },
          { name: 'Дорогий малий', sku: 'SKU-2', brand: 'Brand', stock: 5, lastSaleAt: null },
        ],
      });
    });

    it('respects the days argument', async () => {
      const product = await createProduct({ name: 'Старий', stock: 3 });
      await createSale(new Date(NOW.getTime() - 20 * DAY), product.id, 1, '10.00');

      const sixty = await run('dead_stock', {});
      const ten = await run('dead_stock', { days: 10 });

      expect(sixty.result.total).toBe(0);
      expect(ten.result.rows.map((row) => row.name)).toEqual(['Старий']);
    });

    it('caps rows at 100 and keeps the real total', async () => {
      for (let index = 0; index < 103; index += 1) {
        await createProduct({ stock: 1 });
      }

      const outcome = await run('dead_stock', {});

      expect(outcome.result.rows).toHaveLength(100);
      expect(outcome.result.total).toBe(103);
    });
  });

  it('order_list: result has the model fields and orderList carries the full list for the screen', async () => {
    await createProduct({ name: 'Мус', brand: 'Kallos', stock: 0, minStock: 4, purchasePrice: '120.00' });

    const outcome = await run('order_list', { days: 7, brand: 'kallos' });

    expect(outcome.result.rows).toEqual([{ name: 'Мус', sku: 'SKU-1', brand: 'Kallos', stock: 0, sold: 0, order: 4 }]);
    expect(outcome.orderList?.days).toBe(7);
    expect(outcome.orderList?.items[0].sum).toBe('480.00');
  });

  describe('AC-28: nothing forbidden reaches the model', () => {
    const seedEverything = async () => {
      const customer = await prisma.customer.create({
        data: { phone: SECRETS.customerPhone, name: SECRETS.customerName, note: SECRETS.customerNote },
      });
      const seller = await prisma.user.create({
        data: {
          login: SECRETS.sellerLogin,
          name: SECRETS.sellerName,
          nameKey: SECRETS.sellerName.toLowerCase(),
          passwordHash: 'scrypt$x',
          role: 'SELLER',
        },
      });
      const supplier = await prisma.supplier.create({
        data: { name: SECRETS.supplierName, phone: '+380501234567', note: 'нотатка постачальника' },
      });

      const product = await createProduct({
        name: 'Мус Kallos',
        brand: 'Kallos',
        category: 'Волосся',
        stock: 3,
        minStock: 10,
        purchasePrice: SECRETS.purchasePrice,
      });
      const sale = await createSale(DEC_2_2330_KYIV, product.id, 2, '400.00', {
        customerId: customer.id,
        userId: seller.id,
        unitCost: SECRETS.unitCost,
      });
      await prisma.saleReturn.create({
        data: {
          saleId: sale.id,
          total: '200.00',
          paymentMethod: 'CASH',
          comment: SECRETS.returnComment,
          userId: seller.id,
          createdAt: DEC_2_2330_KYIV,
          items: {
            create: [{ saleItemId: sale.items[0].id, quantity: 1, amount: '200.00', unitCost: SECRETS.unitCost }],
          },
        },
      });
      const receipt = await prisma.receipt.create({
        data: {
          supplierId: supplier.id,
          status: 'POSTED',
          total: '777.77',
          note: SECRETS.receiptNote,
          items: { create: [{ productId: product.id, quantity: 1, unitCost: SECRETS.purchasePrice }] },
        },
      });
      await prisma.stockMovement.create({
        data: {
          productId: product.id,
          type: 'RECEIPT',
          quantity: 1,
          unitCost: SECRETS.purchasePrice,
          supplierId: supplier.id,
          receiptId: receipt.id,
          note: SECRETS.movementNote,
        },
      });
      // Never sold and in stock, so dead_stock has a row too.
      await createProduct({ name: 'Залежалий', stock: 4, purchasePrice: SECRETS.purchasePrice });
    };

    const everyToolCall: [string, unknown][] = [
      ['order_list', { days: 14 }],
      ['products', {}],
      ['product_sales', { from: '2026-12-01', to: '2026-12-03' }],
      ['sales_summary', { from: '2026-12-01', to: '2026-12-03' }],
      ['sales_by_day', { from: '2026-12-01', to: '2026-12-03' }],
      ['sales_by_group', { from: '2026-12-01', to: '2026-12-03', groupBy: 'brand' }],
      ['sales_by_group', { from: '2026-12-01', to: '2026-12-03', groupBy: 'category' }],
      ['dead_stock', { days: 1 }],
    ];

    it.each(everyToolCall)('AC-28: %s has no costs, people, suppliers or notes in result', async (name, args) => {
      await seedEverything();

      const outcome = await run(name, args);
      const json = JSON.stringify(outcome.result);

      expect(outcome.result.rows.length).toBeGreaterThan(0);
      for (const secret of Object.values(SECRETS)) {
        expect(json).not.toContain(secret);
      }
      expect(json).not.toContain('777');
      expect(json).not.toContain('666');
      expect(json).not.toMatch(
        /purchasePrice|unitCost|"cost|costValue|profit|"sum"|customer|supplier|"user|note|comment|phone/i,
      );
    });
  });
});
