import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { createTestPrisma, truncateAllTables } from '../test/test-database.js';
import { ReportsService } from './reports.service.js';

// Kyiv is UTC+2 in December, so a Kyiv day D runs from (D-1)T22:00:00Z to DT21:59:59.999Z.
const DEC_1_START = '2026-11-30T22:00:00.000Z';
const DEC_1_END = '2026-12-01T21:59:59.999Z';
const DEC_5_START = '2026-12-04T22:00:00.000Z';
const DEC_5_END = '2026-12-05T21:59:59.999Z';

const SALE_AT = new Date('2026-12-01T08:00:00.000Z'); // 1 Dec 10:00 Kyiv
const RETURN_AT = new Date('2026-12-05T10:00:00.000Z'); // 5 Dec 12:00 Kyiv

describe('ReportsService with returns (PostgreSQL)', () => {
  let prisma: PrismaService;
  let service: ReportsService;

  const createProduct = (sku: string, name: string) =>
    prisma.product.create({ data: { sku, name, retailPrice: '150.00', purchasePrice: '80.00', stock: 0 } });

  /** A POS sale with one line per entry; returns the sale and its item ids by product id. */
  const createSale = async (createdAt: Date, lines: { productId: number; quantity: number; price: string }[]) => {
    const cents = lines.reduce((sum, line) => sum + Math.round(Number(line.price) * 100) * line.quantity, 0);
    const total = (cents / 100).toFixed(2);
    const sale = await prisma.sale.create({
      data: {
        source: 'POS',
        subtotal: total,
        discount: '0.00',
        total,
        paymentMethod: 'CASH',
        createdAt,
        items: {
          create: lines.map((line) => ({
            productId: line.productId,
            quantity: line.quantity,
            price: line.price,
            basePrice: line.price,
            unitCost: '80.00',
            discount: '0.00',
          })),
        },
      },
      include: { items: true },
    });
    return sale;
  };

  /** A return of `quantity` units of one sale line, refunding `amount`. */
  const createReturn = (saleId: number, saleItemId: number, quantity: number, amount: string, createdAt: Date) =>
    prisma.saleReturn.create({
      data: {
        saleId,
        total: amount,
        paymentMethod: 'CASH',
        createdAt,
        items: { create: [{ saleItemId, quantity, amount, unitCost: '80.00' }] },
      },
    });

  beforeAll(async () => {
    prisma = createTestPrisma();
    await prisma.$connect();
    service = new ReportsService(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await truncateAllTables(prisma);
  });

  describe('summary', () => {
    const seedAc21 = async () => {
      const cream = await createProduct('CREAM-1', 'Крем');
      const sale = await createSale(SALE_AT, [{ productId: cream.id, quantity: 2, price: '150.00' }]);
      await createReturn(sale.id, sale.items[0].id, 1, '150.00', RETURN_AT);
      return cream;
    };

    it('AC-23: 1-5 Dec shows revenue net of the return, the returns total, 1 receipt and 1 cream', async () => {
      const cream = await seedAc21();

      const summary = await service.summary(DEC_1_START, DEC_5_END);

      expect(typeof summary.revenue).toBe('string');
      expect(typeof summary.returns).toBe('string');
      expect(summary.revenue).toBe('150.00');
      expect(summary.returns).toBe('150.00');
      expect(summary.receipts).toBe(1);
      expect(summary.topProducts).toEqual([{ productId: cream.id, name: 'Крем', quantity: 1 }]);
    });

    it('AC-23: 5 Dec alone has negative revenue, receipts 0 and no cream in top products', async () => {
      await seedAc21();

      const summary = await service.summary(DEC_5_START, DEC_5_END);

      expect(typeof summary.revenue).toBe('string');
      expect(typeof summary.returns).toBe('string');
      expect(summary.revenue).toBe('-150.00');
      expect(summary.returns).toBe('150.00');
      expect(summary.receipts).toBe(0);
      expect(summary.topProducts).toEqual([]);
    });

    it('AC-23: 1 Dec alone is unaffected by the later return', async () => {
      const cream = await seedAc21();

      const summary = await service.summary(DEC_1_START, DEC_1_END);

      expect(summary.revenue).toBe('300.00');
      expect(summary.returns).toBe('0.00');
      expect(summary.receipts).toBe(1);
      expect(summary.topProducts).toEqual([{ productId: cream.id, name: 'Крем', quantity: 2 }]);
    });

    it('edge: no sales and no returns gives string zeros', async () => {
      const summary = await service.summary(DEC_1_START, DEC_5_END);

      expect(typeof summary.revenue).toBe('string');
      expect(typeof summary.returns).toBe('string');
      expect(summary.revenue).toBe('0.00');
      expect(summary.returns).toBe('0.00');
      expect(summary.receipts).toBe(0);
      expect(summary.topProducts).toEqual([]);
    });

    it('edge: a fully returned product drops out of the top, others stay', async () => {
      const cream = await createProduct('CREAM-1', 'Крем');
      const soap = await createProduct('SOAP-1', 'Мило');
      const sale = await createSale(SALE_AT, [
        { productId: cream.id, quantity: 2, price: '150.00' },
        { productId: soap.id, quantity: 1, price: '50.00' },
      ]);
      await createReturn(sale.id, sale.items.find((item) => item.productId === cream.id)!.id, 2, '300.00', RETURN_AT);

      const summary = await service.summary(DEC_1_START, DEC_5_END);

      expect(summary.revenue).toBe('50.00');
      expect(summary.returns).toBe('300.00');
      expect(summary.topProducts).toEqual([{ productId: soap.id, name: 'Мило', quantity: 1 }]);
    });

    it('edge: top products are ordered by net quantity (sold minus returned), not by units sold', async () => {
      const cream = await createProduct('CREAM-1', 'Крем');
      const soap = await createProduct('SOAP-1', 'Мило');
      const shampoo = await createProduct('SHAMP-1', 'Шампунь');
      // Sold: shampoo 6, soap 3, cream 2. Returned: shampoo 4, cream 1. Net: soap 3, shampoo 2, cream 1.
      const sale = await createSale(SALE_AT, [
        { productId: cream.id, quantity: 2, price: '150.00' },
        { productId: soap.id, quantity: 3, price: '50.00' },
        { productId: shampoo.id, quantity: 6, price: '100.00' },
      ]);
      const itemOf = (productId: number) => sale.items.find((item) => item.productId === productId)!.id;
      await createReturn(sale.id, itemOf(shampoo.id), 4, '400.00', RETURN_AT);
      await createReturn(sale.id, itemOf(cream.id), 1, '150.00', RETURN_AT);

      const summary = await service.summary(DEC_1_START, DEC_5_END);

      expect(summary.topProducts).toEqual([
        { productId: soap.id, name: 'Мило', quantity: 3 },
        { productId: shampoo.id, name: 'Шампунь', quantity: 2 },
        { productId: cream.id, name: 'Крем', quantity: 1 },
      ]);
    });

    it('edge: only the 10 products with the highest net quantity are returned', async () => {
      const lines: { productId: number; quantity: number; price: string }[] = [];
      for (let index = 1; index <= 11; index += 1) {
        const product = await createProduct(`P-${index}`, `Товар ${index}`);
        lines.push({ productId: product.id, quantity: index, price: '10.00' });
      }
      await createSale(SALE_AT, lines);

      const summary = await service.summary(DEC_1_START, DEC_5_END);

      expect(summary.topProducts).toHaveLength(10);
      expect(summary.topProducts.map((product) => product.quantity)).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
    });
  });

  const money = (value: unknown) => Number(value).toFixed(2);

  /** The AC-21 data: a sale of 2 creams on 1 Dec, a return of 1 on 5 Dec. */
  const seedAc21 = async () => {
    const cream = await createProduct('CREAM-1', 'Крем');
    await prisma.product.update({ where: { id: cream.id }, data: { brand: 'Бренд' } });
    const sale = await createSale(SALE_AT, [{ productId: cream.id, quantity: 2, price: '150.00' }]);
    await createReturn(sale.id, sale.items[0].id, 1, '150.00', RETURN_AT);
    return { cream, sale };
  };

  const dayRow = (rows: any[], day: string) => {
    const row = rows.find((candidate) => candidate.day === day);
    expect(row, `row for ${day}`).toBeDefined();
    return {
      receipts: Number(row.receipts),
      discount: money(row.discount),
      revenue: money(row.revenue),
      cost: money(row.cost),
      profit: money(row.profit),
    };
  };

  describe('salesByDay', () => {
    it('AC-21: 1 Dec shows the sale, 5 Dec shows the return as negative revenue, cost and profit', async () => {
      await seedAc21();

      const rows = (await service.salesByDay(DEC_1_START, DEC_5_END)) as any[];

      expect(rows.map((row) => row.day)).toEqual(['2026-12-01', '2026-12-05']);
      expect(dayRow(rows, '2026-12-01')).toEqual({
        receipts: 1,
        discount: '0.00',
        revenue: '300.00',
        cost: '160.00',
        profit: '140.00',
      });
      expect(dayRow(rows, '2026-12-05')).toEqual({
        receipts: 0,
        discount: '0.00',
        revenue: '-150.00',
        cost: '-80.00',
        profit: '-70.00',
      });
    });

    it('AC-21: the rows add up to 150 revenue, 80 cost and 70 profit', async () => {
      await seedAc21();

      const rows = (await service.salesByDay(DEC_1_START, DEC_5_END)) as any[];

      const sum = (key: string) => rows.reduce((total, row) => total + Number(row[key]), 0).toFixed(2);
      expect(sum('revenue')).toBe('150.00');
      expect(sum('cost')).toBe('80.00');
      expect(sum('profit')).toBe('70.00');
    });

    it('edge: a sale and a return on the same day net in one row', async () => {
      const { sale } = await seedAc21();
      // A second return of the remaining unit, on 1 Dec 14:00 Kyiv, same day as the sale.
      await createReturn(sale.id, sale.items[0].id, 1, '150.00', new Date('2026-12-01T12:00:00.000Z'));

      const rows = (await service.salesByDay(DEC_1_START, DEC_1_END)) as any[];

      expect(rows).toHaveLength(1);
      expect(dayRow(rows, '2026-12-01')).toEqual({
        receipts: 1,
        discount: '0.00',
        revenue: '150.00',
        cost: '80.00',
        profit: '70.00',
      });
    });

    it('edge: a return just after 22:00Z on 4 Dec counts on 5 Dec, just before it on 4 Dec', async () => {
      const cream = await createProduct('CREAM-1', 'Крем');
      const sale = await createSale(SALE_AT, [{ productId: cream.id, quantity: 2, price: '150.00' }]);
      const itemId = sale.items[0].id;
      await createReturn(sale.id, itemId, 1, '150.00', new Date('2026-12-04T21:59:00.000Z')); // 4 Dec 23:59 Kyiv
      await createReturn(sale.id, itemId, 1, '150.00', new Date('2026-12-04T22:00:30.000Z')); // 5 Dec 00:00:30 Kyiv

      const rows = (await service.salesByDay(DEC_1_START, DEC_5_END)) as any[];

      expect(rows.map((row) => row.day)).toEqual(['2026-12-01', '2026-12-04', '2026-12-05']);
      expect(dayRow(rows, '2026-12-04').revenue).toBe('-150.00');
      expect(dayRow(rows, '2026-12-05')).toEqual({
        receipts: 0,
        discount: '0.00',
        revenue: '-150.00',
        cost: '-80.00',
        profit: '-70.00',
      });
    });

    it('edge: a day with a discounted sale keeps its discount after a return on another day', async () => {
      const cream = await createProduct('CREAM-1', 'Крем');
      const sale = await prisma.sale.create({
        data: {
          source: 'POS',
          subtotal: '300.00',
          discount: '10.00',
          total: '290.00',
          paymentMethod: 'CASH',
          createdAt: SALE_AT,
          items: {
            create: [
              {
                productId: cream.id,
                quantity: 2,
                price: '150.00',
                basePrice: '150.00',
                unitCost: '80.00',
                discount: '10.00',
              },
            ],
          },
        },
        include: { items: true },
      });
      await createReturn(sale.id, sale.items[0].id, 1, '145.00', RETURN_AT);

      const rows = (await service.salesByDay(DEC_1_START, DEC_5_END)) as any[];

      expect(dayRow(rows, '2026-12-01').discount).toBe('10.00');
      expect(dayRow(rows, '2026-12-05')).toEqual({
        receipts: 0,
        discount: '0.00',
        revenue: '-145.00',
        cost: '-80.00',
        profit: '-65.00',
      });
    });

    it('edge: no sales and no returns gives no rows', async () => {
      await expect(service.salesByDay(DEC_1_START, DEC_5_END)).resolves.toEqual([]);
    });
  });

  describe('salesByGroup', () => {
    const groupRow = (rows: any[], group: string) => {
      const row = rows.find((candidate) => candidate.group === group);
      expect(row, `group ${group}`).toBeDefined();
      return {
        quantity: Number(row.quantity),
        discount: money(row.discount),
        revenue: money(row.revenue),
        cost: money(row.cost),
        profit: money(row.profit),
      };
    };

    it('AC-22: 1-5 Dec the brand group nets the return out of quantity, revenue, cost and profit', async () => {
      await seedAc21();

      const rows = (await service.salesByGroup('brand', DEC_1_START, DEC_5_END)) as any[];

      expect(rows).toHaveLength(1);
      expect(groupRow(rows, 'Бренд')).toEqual({
        quantity: 1,
        discount: '0.00',
        revenue: '150.00',
        cost: '80.00',
        profit: '70.00',
      });
    });

    it('AC-22: 5 Dec alone shows the return as negative quantity, revenue, cost and profit', async () => {
      await seedAc21();

      const rows = (await service.salesByGroup('brand', DEC_5_START, DEC_5_END)) as any[];

      expect(groupRow(rows, 'Бренд')).toEqual({
        quantity: -1,
        discount: '0.00',
        revenue: '-150.00',
        cost: '-80.00',
        profit: '-70.00',
      });
    });

    it('AC-22: a discounted sale line keeps its discount in the group after a partial return', async () => {
      const cream = await createProduct('CREAM-1', 'Крем');
      await prisma.product.update({ where: { id: cream.id }, data: { brand: 'Бренд' } });
      const sale = await prisma.sale.create({
        data: {
          source: 'POS',
          subtotal: '300.00',
          discount: '10.00',
          total: '290.00',
          paymentMethod: 'CASH',
          createdAt: SALE_AT,
          items: {
            create: [
              {
                productId: cream.id,
                quantity: 2,
                price: '150.00',
                basePrice: '150.00',
                unitCost: '80.00',
                discount: '10.00',
              },
            ],
          },
        },
        include: { items: true },
      });
      await createReturn(sale.id, sale.items[0].id, 1, '145.00', RETURN_AT);

      const rows = (await service.salesByGroup('brand', DEC_1_START, DEC_5_END)) as any[];

      expect(groupRow(rows, 'Бренд')).toEqual({
        quantity: 1,
        discount: '10.00',
        revenue: '145.00',
        cost: '80.00',
        profit: '65.00',
      });
    });

    it('edge: a product without a brand is grouped under the dash, returns included', async () => {
      const cream = await createProduct('CREAM-1', 'Крем');
      const sale = await createSale(SALE_AT, [{ productId: cream.id, quantity: 2, price: '150.00' }]);
      await createReturn(sale.id, sale.items[0].id, 1, '150.00', RETURN_AT);

      const rows = (await service.salesByGroup('brand', DEC_1_START, DEC_5_END)) as any[];

      expect(rows).toHaveLength(1);
      expect(groupRow(rows, '—').quantity).toBe(1);
    });
  });
});
