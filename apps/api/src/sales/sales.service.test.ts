import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { ChannelSurchargeService } from './channel-surcharge.service.js';
import type { FiscalService } from './fiscal.service.js';
import { SalesService } from './sales.service.js';
import { asReporter, createFakeReporter, type FakeReporter } from '../test/fake-reporter.js';
import { expectCoded } from '../test/expect-coded.js';

const soap = {
  id: 1,
  name: 'Soap',
  stock: 5,
  isActive: true,
  retailPrice: new Prisma.Decimal('50.00'),
  purchasePrice: new Prisma.Decimal('30.00'),
};

function createPrismaMock() {
  const prisma = {
    product: {
      findMany: vi.fn().mockResolvedValue([soap]),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    customer: { upsert: vi.fn().mockResolvedValue({ id: 9 }) },
    sale: {
      create: vi.fn().mockResolvedValue({ id: 100 }),
      update: vi.fn().mockImplementation(({ data }) => Promise.resolve({ id: 100, ...data })),
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
    stockMovement: { create: vi.fn() },
    $transaction: vi.fn((callback: (tx: unknown) => unknown) => callback(prisma)),
  };
  return prisma;
}

describe('SalesService', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let fiscal: { fiscalize: ReturnType<typeof vi.fn> };
  let service: SalesService;
  let reporter: FakeReporter;

  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    prisma = createPrismaMock();
    fiscal = { fiscalize: vi.fn().mockResolvedValue({ status: 'SKIPPED', fiscalId: null }) };
    reporter = createFakeReporter();
    service = new SalesService(
      prisma as unknown as PrismaService,
      fiscal as unknown as FiscalService,
      asReporter(reporter),
      { percentFor: vi.fn().mockResolvedValue(new Prisma.Decimal(0)) } as unknown as ChannelSurchargeService,
    );
  });

  describe('create', () => {
    const dto = { items: [{ productId: 1, quantity: 2 }], paymentMethod: 'CASH' as const };

    it('saves the sale with decimal totals, item prices and cost at the moment of sale', async () => {
      await service.create(dto, 4);

      const { data } = prisma.sale.create.mock.calls[0][0];
      expect(data.subtotal.toFixed(2)).toBe('100.00');
      expect(data.total.toFixed(2)).toBe('100.00');
      expect(data.paymentMethod).toBe('CASH');
      expect(data.customerId).toBeUndefined();
      expect(data.items.create).toEqual([
        {
          productId: 1,
          quantity: 2,
          price: soap.retailPrice,
          basePrice: soap.retailPrice,
          discount: new Prisma.Decimal(0),
          unitCost: soap.purchasePrice,
        },
      ]);
    });

    it('AC-17: writes the id of the current user to Sale.userId', async () => {
      await service.create(dto, 4);

      const { data } = prisma.sale.create.mock.calls[0][0];
      expect(data.userId).toBe(4);
    });

    it('stores the whole discount on each line', async () => {
      await service.create(
        {
          items: [{ productId: 1, quantity: 2, discountPercent: 10 }],
          paymentMethod: 'CASH',
          discount: 5,
        },
        4,
      );

      const { data } = prisma.sale.create.mock.calls[0][0];
      // 10% of 100.00 on the line, then 5.00 off the receipt
      expect(data.items.create[0].discount.toFixed(2)).toBe('15.00');
      expect(data.discount.toFixed(2)).toBe('15.00');
      expect(data.total.toFixed(2)).toBe('85.00');
    });

    it('AC-13, AC-14: decreases stock atomically for active products without a stock condition, and writes a SALE movement', async () => {
      await service.create(dto, 4);

      expect(prisma.product.updateMany).toHaveBeenCalledWith({
        where: { id: 1, isActive: true },
        data: { stock: { decrement: 2 } },
      });
      expect(prisma.stockMovement.create).toHaveBeenCalledWith({
        data: { productId: 1, type: 'SALE', quantity: -2, saleId: 100 },
      });
    });

    it('links the customer by phone', async () => {
      await service.create({ ...dto, customerPhone: '+380501234567' }, 4);

      expect(prisma.customer.upsert).toHaveBeenCalledWith({
        where: { phone: '+380501234567' },
        update: {},
        create: { phone: '+380501234567' },
      });
      expect(prisma.sale.create.mock.calls[0][0].data.customerId).toBe(9);
    });

    it('applies a percent discount from the request', async () => {
      await service.create({ ...dto, discountPercent: 10 }, 4);

      const { data } = prisma.sale.create.mock.calls[0][0];
      expect(data.discount.toFixed(2)).toBe('10.00');
      expect(data.total.toFixed(2)).toBe('90.00');
    });

    it('rejects an amount and a percent discount together with DISCOUNT_AMOUNT_AND_PERCENT', async () => {
      await expectCoded(
        () => service.create({ ...dto, discount: 5, discountPercent: 5 }, 4),
        'DISCOUNT_AMOUNT_AND_PERCENT',
      );
      expect(prisma.sale.create).not.toHaveBeenCalled();
    });

    it('AC-14: sells more than is in stock (3 of 1) and writes SALE -3', async () => {
      prisma.product.findMany.mockResolvedValue([{ ...soap, stock: 1 }]);

      await service.create({ items: [{ productId: 1, quantity: 3 }], paymentMethod: 'CASH' }, 4);

      expect(prisma.product.updateMany).toHaveBeenCalledWith({
        where: { id: 1, isActive: true },
        data: { stock: { decrement: 3 } },
      });
      expect(prisma.stockMovement.create).toHaveBeenCalledWith({
        data: { productId: 1, type: 'SALE', quantity: -3, saleId: 100 },
      });
    });

    it('rejects an archived product before writing anything', async () => {
      prisma.product.findMany.mockResolvedValue([{ ...soap, name: 'Мус Old', isActive: false }]);

      await expectCoded(() => service.create(dto, 4), 'PRODUCT_ARCHIVED', { name: 'Мус Old' });
      expect(prisma.sale.create).not.toHaveBeenCalled();
      expect(prisma.product.updateMany).not.toHaveBeenCalled();
    });

    it('updateMany count 0 (archived between read and write) gives PRODUCT_ARCHIVED for "Soap"', async () => {
      prisma.product.updateMany.mockResolvedValue({ count: 0 });

      await expectCoded(() => service.create(dto, 4), 'PRODUCT_ARCHIVED', { name: 'Soap' });
      expect(fiscal.fiscalize).not.toHaveBeenCalled();
    });

    it('stores the fiscal result after the transaction', async () => {
      fiscal.fiscalize.mockResolvedValue({ status: 'FISCALIZED', fiscalId: 'FN-1' });

      const sale = await service.create(dto, 4);

      expect(fiscal.fiscalize).toHaveBeenCalledWith({ id: 100 });
      expect(sale).toMatchObject({ id: 100, fiscalStatus: 'FISCALIZED', fiscalId: 'FN-1' });
    });

    it('keeps the sale and marks it FAILED when PRRO is down', async () => {
      fiscal.fiscalize.mockRejectedValue(new Error('PRRO timeout'));

      const sale = await service.create(dto, 4);

      expect(sale).toMatchObject({ id: 100, fiscalStatus: 'FAILED' });
    });

    it('AC-3: a failed fiscalization sends one warning with the error, kind sale and the receipt number', async () => {
      const failure = new Error('PRRO timeout');
      fiscal.fiscalize.mockRejectedValue(failure);

      const sale = await service.create(dto, 4);

      expect(sale).toMatchObject({ id: 100, fiscalStatus: 'FAILED' });
      expect(reporter.warn).toHaveBeenCalledTimes(1);
      expect(reporter.warn).toHaveBeenCalledWith('Fiscalization failed', failure, { kind: 'sale', number: '100' });
      expect(reporter.report).not.toHaveBeenCalled();
    });

    it('AC-4: SKIPPED (Checkbox not configured) sends no event', async () => {
      fiscal.fiscalize.mockResolvedValue({ status: 'SKIPPED', fiscalId: null });

      await service.create(dto, 4);

      expect(reporter.warn).not.toHaveBeenCalled();
      expect(reporter.report).not.toHaveBeenCalled();
    });

    it('a successful fiscalization sends no event', async () => {
      fiscal.fiscalize.mockResolvedValue({ status: 'FISCALIZED', fiscalId: 'FN-1' });

      await service.create(dto, 4);

      expect(reporter.warn).not.toHaveBeenCalled();
      expect(reporter.report).not.toHaveBeenCalled();
    });
  });

  describe('list', () => {
    const row = (id: number, returnedQuantity: number) => ({
      id,
      createdAt: new Date('2026-12-01T10:40:00.000Z'),
      source: 'POS' as const,
      total: new Prisma.Decimal('300'),
      paymentMethod: 'CARD' as const,
      user: { name: 'Олена' },
      items: [{ quantity: 2, returnedQuantity }],
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('AC-1: queries the whole Kyiv day (winter, UTC+2), newest first, with no take limit', async () => {
      prisma.sale.findMany.mockResolvedValue([]);

      await service.list('2026-12-01');

      const args = prisma.sale.findMany.mock.calls[0][0];
      expect(args.where.createdAt).toEqual({
        gte: new Date('2026-11-30T22:00:00.000Z'),
        lt: new Date('2026-12-01T22:00:00.000Z'),
      });
      expect(args.orderBy).toEqual({ createdAt: 'desc' });
      expect(args.take).toBeUndefined();
    });

    it('AC-1: uses the summer offset (UTC+3) for a July day', async () => {
      prisma.sale.findMany.mockResolvedValue([]);

      await service.list('2026-07-01');

      const { where } = prisma.sale.findMany.mock.calls[0][0];
      expect(where.createdAt).toEqual({
        gte: new Date('2026-06-30T21:00:00.000Z'),
        lt: new Date('2026-07-01T21:00:00.000Z'),
      });
    });

    it('AC-1: without a date lists the current Kyiv day', async () => {
      vi.useFakeTimers();
      // 22:30Z on 1 Dec is already 2 Dec in Kyiv
      vi.setSystemTime(new Date('2026-12-01T22:30:00.000Z'));
      prisma.sale.findMany.mockResolvedValue([]);

      await service.list();

      const { where } = prisma.sale.findMany.mock.calls[0][0];
      expect(where.createdAt).toEqual({
        gte: new Date('2026-12-01T22:00:00.000Z'),
        lt: new Date('2026-12-02T22:00:00.000Z'),
      });
    });

    it('AC-1, AC-13: maps rows to SaleListItem with return status', async () => {
      prisma.sale.findMany.mockResolvedValue([row(102, 0), row(101, 2)]);

      const result = await service.list('2026-12-01');

      expect(result).toEqual([
        {
          id: 102,
          createdAt: '2026-12-01T10:40:00.000Z',
          source: 'POS',
          total: '300.00',
          paymentMethod: 'CARD',
          returnStatus: 'NONE',
          sellerName: 'Олена',
        },
        {
          id: 101,
          createdAt: '2026-12-01T10:40:00.000Z',
          source: 'POS',
          total: '300.00',
          paymentMethod: 'CARD',
          returnStatus: 'FULL',
          sellerName: 'Олена',
        },
      ]);
    });

    it('AC-17: loads the author name together with the sales', async () => {
      prisma.sale.findMany.mockResolvedValue([]);

      await service.list('2026-12-01');

      const { include } = prisma.sale.findMany.mock.calls[0][0];
      expect(include.user).toEqual({ select: { name: true } });
    });

    it('AC-19: sellerName is null for a sale without an author', async () => {
      prisma.sale.findMany.mockResolvedValue([{ ...row(5, 0), user: null }]);

      const result = await service.list('2026-12-01');

      expect(result[0].sellerName).toBeNull();
    });

    it('AC-1: makes a single query (no N+1)', async () => {
      prisma.sale.findMany.mockResolvedValue([row(1, 0), row(2, 0)]);

      await service.list('2026-12-01');

      expect(prisma.sale.findMany).toHaveBeenCalledTimes(1);
    });
  });

  describe('get', () => {
    const saleRow = {
      id: 101,
      createdAt: new Date('2026-12-01T08:15:00.000Z'),
      source: 'POS' as const,
      subtotal: new Prisma.Decimal('750.00'),
      discount: new Prisma.Decimal('10.00'),
      total: new Prisma.Decimal('740.00'),
      paymentMethod: 'CARD' as const,
      fiscalStatus: 'SKIPPED' as const,
      fiscalId: null,
      customer: { phone: '+380501234567' },
      user: { name: 'Олена' },
      items: [
        {
          id: 501,
          productId: 7,
          quantity: 3,
          returnedQuantity: 1,
          price: new Prisma.Decimal('150.00'),
          basePrice: new Prisma.Decimal('150.00'),
          discount: new Prisma.Decimal('10.00'),
          product: { name: 'Шампунь', sku: 'SH-01' },
        },
      ],
      returns: [],
    };

    it('AC-2, AC-3: returns the sale detail in the contract shape', async () => {
      prisma.sale.findUnique.mockResolvedValue(saleRow);

      const detail = await service.get(101);

      expect(prisma.sale.findUnique).toHaveBeenCalledTimes(1);
      expect(prisma.sale.findUnique.mock.calls[0][0].where).toEqual({ id: 101 });
      expect(detail).toMatchObject({
        id: 101,
        total: '740.00',
        customerPhone: '+380501234567',
        returnStatus: 'PARTIAL',
        returnable: true,
        returns: [],
      });
      expect(detail.items[0]).toMatchObject({ productName: 'Шампунь', sku: 'SH-01', amount: '440.00' });
    });

    it('AC-17: includes the author of the sale and of each return', async () => {
      prisma.sale.findUnique.mockResolvedValue({
        ...saleRow,
        returns: [
          {
            id: 12,
            saleId: 101,
            createdAt: new Date('2026-12-03T09:00:00.000Z'),
            total: new Prisma.Decimal('146.67'),
            paymentMethod: 'CARD' as const,
            fiscalStatus: 'SKIPPED' as const,
            fiscalId: null,
            comment: null,
            user: { name: 'Іван' },
            items: [{ saleItemId: 501, quantity: 1, amount: new Prisma.Decimal('146.67') }],
          },
        ],
      });

      const detail = await service.get(101);

      const { include } = prisma.sale.findUnique.mock.calls[0][0];
      expect(include.user).toEqual({ select: { name: true } });
      expect(include.returns.include.user).toEqual({ select: { name: true } });
      expect(detail.sellerName).toBe('Олена');
      expect(detail.returns[0].userName).toBe('Іван');
    });

    it('AC-19: sellerName is null for an old or imported sale', async () => {
      prisma.sale.findUnique.mockResolvedValue({ ...saleRow, user: null });

      const detail = await service.get(101);

      expect(detail.sellerName).toBeNull();
    });

    it('throws SALE_NOT_FOUND (404) with the id for an unknown sale', async () => {
      prisma.sale.findUnique.mockResolvedValue(null);

      await expectCoded(() => service.get(5), 'SALE_NOT_FOUND', { id: 5 });
    });

    it('AC-1: throws SALE_NOT_FOUND without querying the database for an id above the int4 range', async () => {
      await expectCoded(() => service.get(4820000000017), 'SALE_NOT_FOUND', { id: 4820000000017 });

      expect(prisma.sale.findUnique).not.toHaveBeenCalled();
    });

    it('AC-2: still queries the database for the largest id inside the int4 range', async () => {
      prisma.sale.findUnique.mockResolvedValue(null);

      await expectCoded(() => service.get(2147483647), 'SALE_NOT_FOUND', { id: 2147483647 });

      expect(prisma.sale.findUnique).toHaveBeenCalledTimes(1);
    });
  });
});
