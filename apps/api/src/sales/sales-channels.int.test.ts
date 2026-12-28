import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { ReportsService } from '../reports/reports.service.js';
import { expectCoded } from '../test/expect-coded.js';
import { asReporter, createFakeReporter } from '../test/fake-reporter.js';
import { createTestPrisma, truncateAllTables } from '../test/test-database.js';
import { ChannelSurchargeService } from './channel-surcharge.service.js';
import { FiscalService } from './fiscal.service.js';
import { SaleReturnsService } from './sale-returns.service.js';
import { SalesService } from './sales.service.js';

const NOVEMBER = ['2026-11-01T00:00:00.000Z', '2026-11-30T21:59:59.999Z'] as const;
const DECEMBER = ['2026-11-30T22:00:00.000Z', '2026-12-31T21:59:59.999Z'] as const;
const IN_NOVEMBER = new Date('2026-11-10T10:00:00.000Z');
const IN_DECEMBER = new Date('2026-12-10T10:00:00.000Z');

/** Report rows as the client gets them: Decimal becomes a string in JSON. */
const asJson = (rows: unknown) => JSON.parse(JSON.stringify(rows)) as Record<string, unknown>[];

describe('sales channels (PostgreSQL)', () => {
  let prisma: PrismaService;
  let surcharge: ChannelSurchargeService;
  let sales: SalesService;
  let returns: SaleReturnsService;
  let reports: ReportsService;
  let creamId: number;

  beforeAll(async () => {
    prisma = createTestPrisma();
    await prisma.$connect();
    const fiscal = new FiscalService({ get: () => undefined } as unknown as ConfigService);
    const reporter = asReporter(createFakeReporter());
    surcharge = new ChannelSurchargeService(prisma);
    sales = new SalesService(prisma, fiscal, reporter, surcharge);
    returns = new SaleReturnsService(prisma, fiscal, reporter);
    reports = new ReportsService(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
    await truncateAllTables(prisma);
    const cream = await prisma.product.create({
      data: { sku: 'CREAM', name: 'Cream', retailPrice: '500.00', purchasePrice: '300.00', stock: 10 },
    });
    creamId = cream.id;
  });

  /** The sale of AC-5: 2 creams at 550.00 with a 5% line discount, total 1045.00. */
  const sellOnHoroshop = (surchargePercent = 10) =>
    sales.create(
      {
        items: [{ productId: creamId, quantity: 2, basePrice: 500, discountPercent: 5 }],
        channel: 'HOROSHOP',
        surchargePercent,
        paymentMethod: 'CARD',
      },
      null,
    );

  const returnOne = async (saleId: number) => {
    const item = await prisma.saleItem.findFirstOrThrow({ where: { saleId } });
    return returns.create(saleId, { items: [{ saleItemId: item.id, quantity: 1 }] }, null);
  };

  it('AC-5, AC-12, AC-14: a Horoshop sale keeps the surcharge, and one unit is refunded at the paid price', async () => {
    const { id } = await sellOnHoroshop();

    expect(await sales.get(id)).toMatchObject({
      channel: 'HOROSHOP',
      surcharge: '100.00',
      discount: '55.00',
      total: '1045.00',
    });
    const saleReturn = await returnOne(id);
    expect(saleReturn.total).toBe('522.50');
  });

  it('AC-6: a price below the base price is saved as a discount, with no surcharge', async () => {
    const { id } = await sales.create(
      { items: [{ productId: creamId, quantity: 2, unitPrice: 450 }], paymentMethod: 'CASH' },
      null,
    );

    const sale = await sales.get(id);
    expect(sale).toMatchObject({ channel: 'INSTAGRAM', surcharge: '0.00', discount: '100.00', total: '900.00' });
    expect(sale.items[0].price).toBe('500.00');
  });

  it.each([
    ['the percent', () => surcharge.set(12)],
    ['the base price', () => prisma.product.update({ where: { id: creamId }, data: { retailPrice: '600.00' } })],
  ])('AC-10: changing %s refuses the sale and leaves the stock', async (_name, change) => {
    await change();

    await expectCoded(() => sellOnHoroshop(10), 'PRICES_CHANGED');

    expect(await prisma.sale.count()).toBe(0);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: creamId } })).stock).toBe(10);
  });

  it('AC-9: the percent is 10 until somebody saves another one, and the next sale uses it', async () => {
    expect(await surcharge.get()).toEqual({ percent: '10.00' });

    await surcharge.set(12.5);

    expect(await surcharge.get()).toEqual({ percent: '12.50' });
    const { id } = await sellOnHoroshop(12.5);
    expect((await sales.get(id)).items[0].price).toBe('565.00');
  });

  it('AC-13: correcting the channel moves the sale between report rows and keeps every amount', async () => {
    const { id } = await sellOnHoroshop();
    await returnOne(id);
    const before = await sales.get(id);

    await sales.changeChannel(id, 'INSTAGRAM');

    expect(await sales.get(id)).toEqual({ ...before, channel: 'INSTAGRAM' });
    expect((await prisma.product.findUniqueOrThrow({ where: { id: creamId } })).stock).toBe(9);
    const rows = asJson(await reports.salesByChannel());
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ channel: 'INSTAGRAM', surcharge: '100' });
  });

  it('AC-13: an imported sale cannot get a channel', async () => {
    const { id } = await sellOnHoroshop();
    await prisma.sale.update({ where: { id }, data: { source: 'IMPORT', channel: null } });

    await expectCoded(() => sales.changeChannel(id, 'HOROSHOP'), 'CHANNEL_ONLY_TILL_SALES');
    expect((await sales.get(id)).channel).toBeNull();
  });

  describe('report by channel', () => {
    /** Moves a sale and its returns to the given days. */
    const setDates = async (saleId: number, soldAt: Date, returnedAt: Date) => {
      await prisma.sale.update({ where: { id: saleId }, data: { createdAt: soldAt } });
      await prisma.saleReturn.updateMany({ where: { saleId }, data: { createdAt: returnedAt } });
    };

    it('AC-15: one row has the sale as sold, and revenue, cost and profit after the return', async () => {
      const { id } = await sellOnHoroshop();
      await returnOne(id);
      await setDates(id, IN_NOVEMBER, IN_NOVEMBER);

      expect(asJson(await reports.salesByChannel(...NOVEMBER))).toEqual([
        {
          channel: 'HOROSHOP',
          receipts: 1,
          discount: '55',
          surcharge: '100',
          returns: '522.5',
          revenue: '522.5',
          cost: '300',
          profit: '222.5',
        },
      ]);
    });

    it('AC-16: a return in the next period counts in the channel of its sale, with 0 receipts', async () => {
      const { id } = await sellOnHoroshop();
      await returnOne(id);
      await setDates(id, IN_NOVEMBER, IN_DECEMBER);

      const [row, ...others] = asJson(await reports.salesByChannel(...DECEMBER));
      expect(others).toEqual([]);
      expect(row).toMatchObject({
        channel: 'HOROSHOP',
        receipts: 0,
        returns: '522.5',
        revenue: '-522.5',
        cost: '-300',
      });
    });

    it('AC-17: "Not specified" comes last, and the revenue adds up to the sales by day', async () => {
      const items = [{ productId: creamId, quantity: 1 }];
      const old = await sales.create({ items, paymentMethod: 'CASH' }, null);
      await prisma.sale.update({ where: { id: old.id }, data: { channel: null } });
      const horoshop = await sellOnHoroshop();
      await sales.create({ items, paymentMethod: 'CASH' }, null);
      await returnOne(horoshop.id);

      const rows = asJson(await reports.salesByChannel());
      const days = asJson(await reports.salesByDay());
      const revenue = (list: Record<string, unknown>[]) => list.reduce((sum, row) => sum + Number(row.revenue), 0);

      expect(rows.map((row) => row.channel)).toEqual(['INSTAGRAM', 'HOROSHOP', null]);
      expect(revenue(rows)).toBe(1522.5);
      expect(revenue(days)).toBe(1522.5);
    });
  });
});
