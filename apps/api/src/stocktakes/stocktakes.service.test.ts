import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { expectCoded } from '../test/expect-coded.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { StocktakesService } from './stocktakes.service.js';

function createPrismaMock() {
  const prisma = {
    stocktake: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      deleteMany: vi.fn(),
    },
    stocktakeItem: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
      update: vi.fn(),
      deleteMany: vi.fn(),
      groupBy: vi.fn(),
    },
    product: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    stockMovement: {
      findMany: vi.fn(),
      create: vi.fn(),
    },
    // Interactive form: runs the callback with the same mock, as if it were the transaction client.
    // Batch form: resolves the array of already started queries.
    $transaction: vi.fn((arg: unknown) => {
      if (Array.isArray(arg)) {
        return Promise.all(arg);
      }
      return (arg as (tx: unknown) => unknown)(prisma);
    }),
  };
  return prisma;
}

const money = (value: string) => new Prisma.Decimal(value);
const at = (time: string) => new Date(`2026-11-19T${time}:00.000Z`);

describe('StocktakesService', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let service: StocktakesService;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new StocktakesService(prisma as unknown as PrismaService);
  });

  it('list: returns a page with the number of lines and of counted lines', async () => {
    prisma.stocktake.findMany.mockResolvedValue([
      { id: 2, status: 'IN_PROGRESS', _count: { items: 10 } },
      { id: 1, status: 'POSTED', _count: { items: 3 } },
    ]);
    prisma.stocktake.count.mockResolvedValue(2);
    prisma.stocktakeItem.groupBy.mockResolvedValue([{ stocktakeId: 2, _count: { _all: 4 } }]);

    const result = await service.list({ status: 'IN_PROGRESS', page: 1, pageSize: 20 });

    expect(result.items).toEqual([
      { id: 2, status: 'IN_PROGRESS', itemCount: 10, countedCount: 4 },
      { id: 1, status: 'POSTED', itemCount: 3, countedCount: 0 },
    ]);
    expect(prisma.stocktake.findMany.mock.calls[0][0]).toMatchObject({ where: { status: 'IN_PROGRESS' }, take: 20 });
  });

  it('get: in progress, expected is the stock at the moment each line was counted', async () => {
    prisma.stocktake.findUnique.mockResolvedValue({
      id: 1,
      status: 'IN_PROGRESS',
      createdAt: at('09:00'),
      items: [
        { productId: 1, counted: 5, countedAt: at('10:00'), product: { stock: 8 } },
        { productId: 2, counted: null, countedAt: null, product: { stock: 3 } },
      ],
    });
    // Two units of product 1 were sold after it was counted.
    prisma.stockMovement.findMany.mockResolvedValue([
      { productId: 1, quantity: -2, createdAt: at('11:00') },
      { productId: 1, quantity: -1, createdAt: at('09:30') },
    ]);

    const result = await service.get(1);

    expect(result.items.map((item) => item.expected)).toEqual([10, 3]);
    expect(prisma.stockMovement.findMany.mock.calls[0][0].where).toEqual({
      productId: { in: [1, 2] },
      createdAt: { gt: at('09:00') },
    });
  });

  it('get: throws 404 for a missing stocktake', async () => {
    prisma.stocktake.findUnique.mockResolvedValue(null);

    await expectCoded(() => service.get(9), 'STOCKTAKE_NOT_FOUND', { id: 9 });
  });

  it('create: fills the lines with the active products of the brand', async () => {
    prisma.stocktake.findFirst.mockResolvedValue(null);
    prisma.product.findMany.mockResolvedValue([{ id: 1 }, { id: 2 }]);
    prisma.stocktake.create.mockResolvedValue({ id: 4 });
    prisma.stocktake.findUnique.mockResolvedValue({ id: 4, status: 'IN_PROGRESS', createdAt: at('09:00'), items: [] });

    await service.create({ scope: 'BRAND', scopeValue: 'Lavanda', note: 'Вітрина' });

    expect(prisma.product.findMany.mock.calls[0][0].where).toEqual({ isActive: true, brand: 'Lavanda' });
    expect(prisma.stocktake.create).toHaveBeenCalledWith({
      data: {
        scope: 'BRAND',
        scopeValue: 'Lavanda',
        note: 'Вітрина',
        items: { create: [{ productId: 1 }, { productId: 2 }] },
      },
    });
  });

  it('create: a custom stocktake starts empty', async () => {
    prisma.stocktake.findFirst.mockResolvedValue(null);
    prisma.stocktake.create.mockResolvedValue({ id: 4 });
    prisma.stocktake.findUnique.mockResolvedValue({ id: 4, status: 'IN_PROGRESS', createdAt: at('09:00'), items: [] });

    await service.create({ scope: 'CUSTOM', scopeValue: 'ignored' });

    expect(prisma.product.findMany).not.toHaveBeenCalled();
    expect(prisma.stocktake.create.mock.calls[0][0].data).toMatchObject({ scopeValue: null, items: { create: [] } });
  });

  it('create: only one stocktake can be in progress', async () => {
    prisma.stocktake.findFirst.mockResolvedValue({ id: 3 });

    await expectCoded(() => service.create({ scope: 'ALL' }), 'STOCKTAKE_ALREADY_ACTIVE', { id: 3 });
    expect(prisma.stocktake.create).not.toHaveBeenCalled();
  });

  it('create: refuses an empty brand', async () => {
    prisma.stocktake.findFirst.mockResolvedValue(null);
    prisma.product.findMany.mockResolvedValue([]);

    await expectCoded(() => service.create({ scope: 'BRAND', scopeValue: 'Nope' }), 'STOCKTAKE_NO_PRODUCTS');
  });

  it('scan: adds one unit to the line', async () => {
    prisma.product.findUnique.mockResolvedValue({ id: 1 });
    prisma.stocktake.findUnique.mockResolvedValue({ status: 'IN_PROGRESS' });
    prisma.stocktakeItem.findUnique.mockResolvedValue({ counted: 2 });
    prisma.stocktakeItem.upsert.mockResolvedValue({ id: 10, counted: 3 });

    const result = await service.scan(1, '482');

    expect(prisma.product.findUnique).toHaveBeenCalledWith({ where: { barcode: '482' } });
    const args = prisma.stocktakeItem.upsert.mock.calls[0][0];
    expect(args.where).toEqual({ stocktakeId_productId: { stocktakeId: 1, productId: 1 } });
    expect(args.update.counted).toBe(3);
    expect(args.update.countedAt).toBeInstanceOf(Date);
    expect(result).toEqual({ item: { id: 10, counted: 3 }, addedOutsideScope: false });
  });

  it('scan: a product that is not in the list gets a new line', async () => {
    prisma.product.findUnique.mockResolvedValue({ id: 5 });
    prisma.stocktake.findUnique.mockResolvedValue({ status: 'IN_PROGRESS' });
    prisma.stocktakeItem.findUnique.mockResolvedValue(null);
    prisma.stocktakeItem.upsert.mockResolvedValue({ id: 11, counted: 1 });

    const result = await service.scan(1, '482');

    expect(prisma.stocktakeItem.upsert.mock.calls[0][0].create).toMatchObject({
      stocktakeId: 1,
      productId: 5,
      counted: 1,
    });
    expect(result.addedOutsideScope).toBe(true);
  });

  it('scan: unknown barcode is a 404', async () => {
    prisma.product.findUnique.mockResolvedValue(null);

    await expectCoded(() => service.scan(1, '000'), 'BARCODE_NOT_FOUND', { barcode: '000' });
  });

  it('setCount: 404 for an unknown product', async () => {
    prisma.product.findUnique.mockResolvedValue(null);

    await expectCoded(() => service.setCount(1, 77, 3), 'PRODUCT_NOT_FOUND', { id: 77 });
    expect(prisma.stocktakeItem.upsert).not.toHaveBeenCalled();
  });

  it('setCount: null clears the count and its time', async () => {
    prisma.product.findUnique.mockResolvedValue({ id: 1 });
    prisma.stocktake.findUnique.mockResolvedValue({ status: 'IN_PROGRESS' });
    prisma.stocktakeItem.findUnique.mockResolvedValue({ counted: 4 });
    prisma.stocktakeItem.upsert.mockResolvedValue({ id: 10, counted: null });

    await service.setCount(1, 1, null);

    expect(prisma.stocktakeItem.upsert.mock.calls[0][0].update).toEqual({ counted: null, countedAt: null });
  });

  it('a posted stocktake cannot be changed', async () => {
    prisma.product.findUnique.mockResolvedValue({ id: 1 });
    prisma.stocktake.findUnique.mockResolvedValue({ status: 'POSTED' });

    await expectCoded(() => service.setCount(1, 1, 3), 'STOCKTAKE_POSTED_READONLY');
    await expectCoded(() => service.removeItem(1, 1), 'STOCKTAKE_POSTED_READONLY');
    expect(prisma.stocktakeItem.upsert).not.toHaveBeenCalled();
    expect(prisma.stocktakeItem.deleteMany).not.toHaveBeenCalled();
  });

  it('remove: deletes only a stocktake in progress', async () => {
    prisma.stocktake.deleteMany.mockResolvedValue({ count: 1 });
    await expect(service.remove(1)).resolves.toEqual({ deleted: true });
    expect(prisma.stocktake.deleteMany).toHaveBeenCalledWith({ where: { id: 1, status: 'IN_PROGRESS' } });

    prisma.stocktake.deleteMany.mockResolvedValue({ count: 0 });
    prisma.stocktake.findUnique.mockResolvedValue({ status: 'POSTED' });
    await expectCoded(() => service.remove(1), 'STOCKTAKE_POSTED_READONLY');
  });

  describe('post', () => {
    const stocktake = {
      id: 1,
      status: 'IN_PROGRESS',
      createdAt: at('09:00'),
      items: [
        // Counted 7 at 10:00, then 2 were sold: 8 left, 9 expected at counting -> -2.
        { id: 101, productId: 1, counted: 7, countedAt: at('10:00') },
        // Counted 4, the system had 4: no change.
        { id: 102, productId: 2, counted: 4, countedAt: at('10:00') },
        // Not counted.
        { id: 103, productId: 3, counted: null, countedAt: null },
      ],
    };
    const products = [
      { id: 1, stock: 7, purchasePrice: money('30.00') },
      { id: 2, stock: 4, purchasePrice: money('10.00') },
      { id: 3, stock: 2, purchasePrice: money('5.00') },
    ];

    beforeEach(() => {
      prisma.stocktake.findUnique
        .mockResolvedValueOnce(stocktake)
        // the final get(); a posted one is returned as stored
        .mockResolvedValueOnce({ ...stocktake, status: 'POSTED' });
      prisma.stocktake.updateMany.mockResolvedValue({ count: 1 });
      prisma.stockMovement.findMany.mockResolvedValue([{ productId: 1, quantity: -2, createdAt: at('11:00') }]);
      prisma.product.findMany.mockResolvedValue(products);
    });

    it('AC-22: sets the stock to the count, ignoring sales made after counting, and stores the note "Ревізія №1"', async () => {
      await service.post(1, 'KEEP');

      expect(prisma.stocktake.updateMany.mock.calls[0][0].where).toEqual({ id: 1, status: 'IN_PROGRESS' });
      expect(prisma.product.update).toHaveBeenCalledTimes(1);
      expect(prisma.product.update).toHaveBeenCalledWith({ where: { id: 1 }, data: { stock: { increment: -2 } } });
      expect(prisma.stockMovement.create).toHaveBeenCalledWith({
        data: {
          productId: 1,
          type: 'ADJUSTMENT',
          quantity: -2,
          unitCost: money('30.00'),
          stocktakeId: 1,
          note: 'Ревізія №1',
        },
      });
      expect(prisma.stocktakeItem.update).toHaveBeenCalledWith({
        where: { id: 101 },
        data: { counted: 7, countedAt: at('10:00'), expected: 9, unitCost: money('30.00') },
      });
      // KEEP: the uncounted line is left alone.
      expect(prisma.stocktakeItem.update).not.toHaveBeenCalledWith(expect.objectContaining({ where: { id: 103 } }));

      const totals = prisma.stocktake.update.mock.calls[0][0].data;
      expect(totals.shortageCost.toFixed(2)).toBe('60.00');
      expect(totals.surplusCost.toFixed(2)).toBe('0.00');
    });

    it('ZERO: uncounted lines are written off', async () => {
      await service.post(1, 'ZERO');

      expect(prisma.product.update).toHaveBeenCalledWith({ where: { id: 3 }, data: { stock: { increment: -2 } } });
      const line = prisma.stocktakeItem.update.mock.calls.find((call) => call[0].where.id === 103)?.[0];
      expect(line.data).toMatchObject({ counted: 0, expected: 2 });
      expect(prisma.stocktake.update.mock.calls[0][0].data.shortageCost.toFixed(2)).toBe('70.00');
    });

    it('AC-26: a sale after counting takes the stock below zero instead of clamping at 0', async () => {
      // Stock was 3, counted 1 at 10:00, then 2 were sold: stock 1, expected 3, difference -2.
      prisma.product.findMany.mockResolvedValue([{ id: 1, stock: 1, purchasePrice: money('30.00') }]);
      const items = [{ ...stocktake.items[0], counted: 1 }];
      prisma.stocktake.findUnique.mockReset();
      prisma.stocktake.findUnique
        .mockResolvedValueOnce({ ...stocktake, items })
        .mockResolvedValueOnce({ ...stocktake, status: 'POSTED', items });

      await service.post(1, 'KEEP');

      expect(prisma.product.update).toHaveBeenCalledWith({ where: { id: 1 }, data: { stock: { increment: -2 } } });
      expect(prisma.stockMovement.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ productId: 1, type: 'ADJUSTMENT', quantity: -2 }),
      });
      expect(prisma.stocktake.update.mock.calls[0][0].data.shortageCost.toFixed(2)).toBe('60.00');
    });

    it('AC-20: counting 3 on stock -2 adds 5', async () => {
      const items = [{ id: 101, productId: 1, counted: 3, countedAt: at('10:00') }];
      prisma.stocktake.findUnique.mockReset();
      prisma.stocktake.findUnique
        .mockResolvedValueOnce({ ...stocktake, items })
        .mockResolvedValueOnce({ ...stocktake, status: 'POSTED', items });
      prisma.stockMovement.findMany.mockResolvedValue([]);
      prisma.product.findMany.mockResolvedValue([{ id: 1, stock: -2, purchasePrice: money('30.00') }]);

      await service.post(1, 'KEEP');

      expect(prisma.product.update).toHaveBeenCalledWith({ where: { id: 1 }, data: { stock: { increment: 5 } } });
      expect(prisma.stocktake.update.mock.calls[0][0].data.surplusCost.toFixed(2)).toBe('150.00');
    });

    it('refuses a stocktake that is already posted', async () => {
      prisma.stocktake.updateMany.mockResolvedValue({ count: 0 });

      await expectCoded(() => service.post(1, 'KEEP'), 'STOCKTAKE_ALREADY_POSTED');
      expect(prisma.product.update).not.toHaveBeenCalled();
    });
  });

  it('post: refuses an empty stocktake', async () => {
    prisma.stocktake.findUnique.mockResolvedValue({ id: 1, status: 'IN_PROGRESS', createdAt: at('09:00'), items: [] });

    await expectCoded(() => service.post(1, 'ZERO'), 'STOCKTAKE_EMPTY');
    expect(prisma.stocktake.updateMany).not.toHaveBeenCalled();
  });
});
