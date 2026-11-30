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

  // T-09 adds the salesByDay and salesByGroup scenarios here, reusing the AC-21 data.
  describe('salesByDay', () => {
    it.todo('AC-21: see T-09');
  });

  describe('salesByGroup', () => {
    it.todo('AC-22: see T-09');
  });
});
