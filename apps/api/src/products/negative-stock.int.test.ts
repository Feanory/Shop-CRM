import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { ReceiptsService } from '../receipts/receipts.service.js';
import { ReportsService } from '../reports/reports.service.js';
import { FiscalService } from '../sales/fiscal.service.js';
import { SaleReturnsService } from '../sales/sale-returns.service.js';
import { ChannelSurchargeService } from '../sales/channel-surcharge.service.js';
import { SalesService } from '../sales/sales.service.js';
import { StocktakesService } from '../stocktakes/stocktakes.service.js';
import { expectCoded } from '../test/expect-coded.js';
import { createTestPrisma, truncateAllTables } from '../test/test-database.js';
import { asReporter, createFakeReporter } from '../test/fake-reporter.js';
import { ProductsService } from './products.service.js';

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('Negative stock (PostgreSQL)', () => {
  let prisma: PrismaService;
  let sales: SalesService;
  let returns: SaleReturnsService;
  let receipts: ReceiptsService;
  let products: ProductsService;
  let stocktakes: StocktakesService;
  let reports: ReportsService;

  const createCream = (stock: number, extra: { minStock?: number } = {}) =>
    prisma.product.create({
      data: {
        sku: 'NIVEA-1',
        name: 'Крем Nivea',
        retailPrice: '120.00',
        purchasePrice: '60.00',
        stock,
        ...extra,
      },
    });

  const stockOf = async (id: number) => (await prisma.product.findUniqueOrThrow({ where: { id } })).stock;

  beforeAll(async () => {
    prisma = createTestPrisma();
    await prisma.$connect();
    const fiscal = new FiscalService({ get: () => undefined } as unknown as ConfigService);
    sales = new SalesService(prisma, fiscal, asReporter(createFakeReporter()), new ChannelSurchargeService(prisma));
    returns = new SaleReturnsService(prisma, fiscal, asReporter(createFakeReporter()));
    receipts = new ReceiptsService(prisma);
    products = new ProductsService(prisma, receipts);
    stocktakes = new StocktakesService(prisma);
    reports = new ReportsService(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
    await truncateAllTables(prisma);
  });

  it('AC-26: stocktake posted after a sale goes below zero: stock 3, counted 1, sold 2 -> -1, ADJUSTMENT -2', async () => {
    const cream = await createCream(3);
    const stocktake = await stocktakes.create({ scope: 'CUSTOM' });
    await stocktakes.setCount(stocktake.id, cream.id, 1);
    await pause(20);
    await sales.create({ items: [{ productId: cream.id, quantity: 2 }], paymentMethod: 'CASH' }, null);
    expect(await stockOf(cream.id)).toBe(1);

    await stocktakes.post(stocktake.id, 'KEEP');

    expect(await stockOf(cream.id)).toBe(-1);
    const adjustments = await prisma.stockMovement.findMany({ where: { productId: cream.id, type: 'ADJUSTMENT' } });
    expect(adjustments).toHaveLength(1);
    expect(adjustments[0].quantity).toBe(-2);
    expect(adjustments[0].stocktakeId).toBe(stocktake.id);
  });

  it('AC-20: stocktake on stock -2 counting 3 -> stock 3, ADJUSTMENT +5', async () => {
    const cream = await createCream(-2);
    const stocktake = await stocktakes.create({ scope: 'CUSTOM' });
    await stocktakes.setCount(stocktake.id, cream.id, 3);

    await stocktakes.post(stocktake.id, 'KEEP');

    expect(await stockOf(cream.id)).toBe(3);
    const adjustments = await prisma.stockMovement.findMany({ where: { productId: cream.id, type: 'ADJUSTMENT' } });
    expect(adjustments).toHaveLength(1);
    expect(adjustments[0].quantity).toBe(5);
  });

  it('AC-19 (existing behaviour): receipt of 10 at 70.00 on stock -2 -> stock 8, purchase price 70.00', async () => {
    const cream = await createCream(-2);
    const draft = await receipts.create({ items: [{ productId: cream.id, quantity: 10, unitCost: 70 }] });

    await receipts.post(draft.id);

    const product = await prisma.product.findUniqueOrThrow({ where: { id: cream.id } });
    expect(product.stock).toBe(8);
    expect(product.purchasePrice.toFixed(2)).toBe('70.00');
  });

  it('AC-21 (existing behaviour): return of 1 on stock -1 -> stock 0, RETURN +1', async () => {
    const cream = await createCream(0);
    const sale = await sales.create({ items: [{ productId: cream.id, quantity: 1 }], paymentMethod: 'CASH' }, null);
    expect(await stockOf(cream.id)).toBe(-1);
    const saleItem = await prisma.saleItem.findFirstOrThrow({ where: { saleId: sale.id } });

    await returns.create(sale.id, { items: [{ saleItemId: saleItem.id, quantity: 1 }] }, null);

    expect(await stockOf(cream.id)).toBe(0);
    const movements = await prisma.stockMovement.findMany({ where: { productId: cream.id, type: 'RETURN' } });
    expect(movements).toHaveLength(1);
    expect(movements[0].quantity).toBe(1);
  });

  it('AC-17 (existing behaviour): stock -1 is in filter "out", not in "low", and in low-stock report with min 0', async () => {
    const cream = await createCream(-1, { minStock: 0 });

    const out = await products.list({ stock: 'out' });
    const low = await products.list({ stock: 'low' });
    const report = await reports.lowStock();

    expect(out.items.map((item) => item.id)).toContain(cream.id);
    expect(low.items.map((item) => item.id)).not.toContain(cream.id);
    expect(report.map((row) => row.id)).toContain(cream.id);
  });

  it('AC-18 (existing behaviour): stock-value ignores a product with stock -1', async () => {
    await createCream(-1);

    const rows = (await reports.stockValue()) as unknown as { units: number; costValue: unknown }[];

    expect(rows).toHaveLength(0);
  });

  it('AC-18 (existing behaviour): stock-value counts only the positive product next to a negative one', async () => {
    await createCream(-1);
    await prisma.product.create({
      data: { sku: 'KALLOS-1', name: 'Шампунь', retailPrice: '100.00', purchasePrice: '40.00', stock: 5 },
    });

    const rows = (await reports.stockValue()) as unknown as { units: number; costValue: { toString(): string } }[];

    expect(rows.reduce((sum, row) => sum + row.units, 0)).toBe(5);
    expect(Number(rows[0].costValue.toString()).toFixed(2)).toBe('200.00');
  });

  it('AC-22 (existing behaviour): write-off of 1 from stock 0 is rejected, stock stays 0', async () => {
    const cream = await createCream(0);

    await expectCoded(() => products.writeOff(cream.id, { quantity: 1, reason: 'Брак' }), 'NOT_ENOUGH_STOCK', {
      stock: 0,
    });
    expect(await stockOf(cream.id)).toBe(0);
    expect(await prisma.stockMovement.count()).toBe(0);
  });
});
