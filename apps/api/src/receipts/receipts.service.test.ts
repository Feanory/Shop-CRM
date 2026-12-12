import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { ReceiptsService } from './receipts.service.js';

function createPrismaMock() {
  const prisma = {
    receipt: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      updateMany: vi.fn(),
      deleteMany: vi.fn(),
    },
    receiptItem: {
      deleteMany: vi.fn(),
      createMany: vi.fn(),
    },
    product: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    supplier: {
      findUnique: vi.fn(),
    },
    stockMovement: {
      create: vi.fn(),
    },
    supplierItemMatch: {
      upsert: vi.fn(),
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

describe('ReceiptsService', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let service: ReceiptsService;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new ReceiptsService(prisma as unknown as PrismaService);
  });

  it('list: returns a page, newest first, with the line count', async () => {
    prisma.receipt.findMany.mockResolvedValue([{ id: 2, status: 'DRAFT', _count: { items: 3 } }]);
    prisma.receipt.count.mockResolvedValue(41);

    const result = await service.list({ status: 'DRAFT', page: 2, pageSize: 20 });

    expect(result).toEqual({ items: [{ id: 2, status: 'DRAFT', itemCount: 3 }], total: 41, page: 2, pageSize: 20 });
    const args = prisma.receipt.findMany.mock.calls[0][0];
    expect(args.where).toEqual({ status: 'DRAFT' });
    expect(args).toMatchObject({ orderBy: { id: 'desc' }, skip: 20, take: 20 });
  });

  it('get: throws 404 when the receipt does not exist', async () => {
    prisma.receipt.findUnique.mockResolvedValue(null);

    await expect(service.get(9)).rejects.toThrow(NotFoundException);
  });

  it('create: saves a draft with its total and does not touch stock', async () => {
    prisma.supplier.findUnique.mockResolvedValue({ id: 7 });
    prisma.product.findMany.mockResolvedValue([{ id: 1 }, { id: 2 }]);
    prisma.receipt.create.mockResolvedValue({ id: 5 });

    await service.create({
      supplierId: 7,
      invoiceNumber: 'РН-42',
      items: [
        { productId: 1, quantity: 5, unitCost: 40.1, retailPrice: 90 },
        { productId: 2, quantity: 3, unitCost: 10 },
      ],
    });

    const data = prisma.receipt.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ supplierId: 7, invoiceNumber: 'РН-42', note: null });
    expect(data.total.toFixed(2)).toBe('230.50');
    expect(data.items.create).toEqual([
      { productId: 1, quantity: 5, unitCost: 40.1, retailPrice: 90 },
      { productId: 2, quantity: 3, unitCost: 10, retailPrice: null },
    ]);
    expect(prisma.product.update).not.toHaveBeenCalled();
    expect(prisma.stockMovement.create).not.toHaveBeenCalled();
  });

  it('create: 404 for an unknown product or supplier', async () => {
    prisma.product.findMany.mockResolvedValue([{ id: 1 }]);
    const items = [
      { productId: 1, quantity: 1, unitCost: 1 },
      { productId: 99, quantity: 1, unitCost: 1 },
    ];

    await expect(service.create({ items })).rejects.toThrow('Product 99 not found');

    prisma.supplier.findUnique.mockResolvedValue(null);
    await expect(service.create({ supplierId: 3, items: [] })).rejects.toThrow('Supplier 3 not found');
    expect(prisma.receipt.create).not.toHaveBeenCalled();
  });

  it('update: replaces the header and all lines of a draft', async () => {
    prisma.product.findMany.mockResolvedValue([{ id: 1 }]);
    prisma.receipt.updateMany.mockResolvedValue({ count: 1 });
    prisma.receipt.findUniqueOrThrow.mockResolvedValue({ id: 5 });

    await service.update(5, { note: 'друга поставка', items: [{ productId: 1, quantity: 2, unitCost: 15 }] });

    const change = prisma.receipt.updateMany.mock.calls[0][0];
    expect(change.where).toEqual({ id: 5, status: 'DRAFT' });
    expect(change.data).toMatchObject({ supplierId: null, note: 'друга поставка' });
    expect(change.data.total.toFixed(2)).toBe('30.00');
    expect(prisma.receiptItem.deleteMany).toHaveBeenCalledWith({ where: { receiptId: 5 } });
    expect(prisma.receiptItem.createMany).toHaveBeenCalledWith({
      data: [{ productId: 1, quantity: 2, unitCost: 15, retailPrice: null, receiptId: 5 }],
    });
  });

  it('update: refuses to change a posted receipt', async () => {
    prisma.receipt.updateMany.mockResolvedValue({ count: 0 });
    prisma.receipt.findUnique.mockResolvedValue({ id: 5 });

    await expect(service.update(5, { items: [] })).rejects.toThrow('Posted receipt cannot be changed');
    expect(prisma.receiptItem.deleteMany).not.toHaveBeenCalled();
  });

  it('remove: deletes a draft only', async () => {
    prisma.receipt.deleteMany.mockResolvedValue({ count: 1 });
    await expect(service.remove(5)).resolves.toEqual({ deleted: true });
    expect(prisma.receipt.deleteMany).toHaveBeenCalledWith({ where: { id: 5, status: 'DRAFT' } });

    prisma.receipt.deleteMany.mockResolvedValue({ count: 0 });
    prisma.receipt.findUnique.mockResolvedValue({ id: 5 });
    await expect(service.remove(5)).rejects.toThrow(BadRequestException);

    prisma.receipt.findUnique.mockResolvedValue(null);
    await expect(service.remove(6)).rejects.toThrow(NotFoundException);
  });

  it('post: adds stock, averages the purchase price and logs a RECEIPT movement per line', async () => {
    prisma.receipt.findUnique.mockResolvedValue({
      id: 5,
      supplierId: 7,
      note: 'поставка',
      items: [
        { productId: 1, quantity: 5, unitCost: money('45.00'), retailPrice: money('99.00') },
        { productId: 2, quantity: 3, unitCost: money('10.00'), retailPrice: null },
      ],
    });
    prisma.receipt.updateMany.mockResolvedValue({ count: 1 });
    prisma.product.findUnique
      .mockResolvedValueOnce({ id: 1, stock: 10, purchasePrice: money('30.00') })
      .mockResolvedValueOnce({ id: 2, stock: 0, purchasePrice: money('0.00') });

    await service.post(5);

    const claim = prisma.receipt.updateMany.mock.calls[0][0];
    expect(claim.where).toEqual({ id: 5, status: 'DRAFT' });
    expect(claim.data.status).toBe('POSTED');
    expect(claim.data.total.toFixed(2)).toBe('255.00');

    const first = prisma.product.update.mock.calls[0][0];
    expect(first.where).toEqual({ id: 1 });
    expect(first.data.stock).toEqual({ increment: 5 });
    // (10 × 30 + 5 × 45) / 15
    expect(first.data.purchasePrice.toFixed(2)).toBe('35.00');
    expect(first.data.retailPrice.toFixed(2)).toBe('99.00');

    const second = prisma.product.update.mock.calls[1][0];
    expect(second.data.purchasePrice.toFixed(2)).toBe('10.00');
    // No new retail price on the line: the product keeps its own.
    expect(second.data).not.toHaveProperty('retailPrice');

    expect(prisma.stockMovement.create).toHaveBeenCalledTimes(2);
    expect(prisma.stockMovement.create.mock.calls[0][0].data).toMatchObject({
      productId: 1,
      type: 'RECEIPT',
      quantity: 5,
      supplierId: 7,
      receiptId: 5,
      note: 'поставка',
    });
  });

  it('post: refuses an empty or an already posted receipt', async () => {
    prisma.receipt.findUnique.mockResolvedValue({ id: 5, items: [] });
    await expect(service.post(5)).rejects.toThrow('Receipt has no items');

    prisma.receipt.findUnique.mockResolvedValue({
      id: 5,
      items: [{ productId: 1, quantity: 1, unitCost: money('1.00'), retailPrice: null }],
    });
    prisma.receipt.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.post(5)).rejects.toThrow('Receipt is already posted');

    expect(prisma.product.update).not.toHaveBeenCalled();
    expect(prisma.stockMovement.create).not.toHaveBeenCalled();
  });

  it('quickReceive: creates and posts a receipt, using the current price when no cost is given', async () => {
    prisma.product.findMany.mockResolvedValue([{ id: 1, stock: 4, purchasePrice: money('30.00') }]);
    prisma.receipt.create.mockResolvedValue({ id: 8 });
    prisma.receipt.findUnique.mockResolvedValue({
      id: 8,
      supplierId: null,
      note: 'з картки',
      items: [{ productId: 1, quantity: 2, unitCost: money('30.00'), retailPrice: null }],
    });
    prisma.receipt.updateMany.mockResolvedValue({ count: 1 });
    prisma.product.findUnique.mockResolvedValue({ id: 1, stock: 4, purchasePrice: money('30.00') });

    const result = await service.quickReceive({ note: 'з картки', items: [{ productId: 1, quantity: 2 }] });

    expect(result).toEqual({ received: 1, receiptId: 8 });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    const line = prisma.receipt.create.mock.calls[0][0].data.items.create[0];
    expect(line).toMatchObject({ productId: 1, quantity: 2 });
    expect(line.unitCost.toFixed(2)).toBe('30.00');
    expect(prisma.product.update.mock.calls[0][0].data.stock).toEqual({ increment: 2 });
    expect(prisma.stockMovement.create).toHaveBeenCalledTimes(1);
  });

  it('quickReceive: 404 for an unknown product', async () => {
    prisma.product.findMany.mockResolvedValue([]);

    await expect(service.quickReceive({ items: [{ productId: 1, quantity: 2 }] })).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.receipt.create).not.toHaveBeenCalled();
  });

  describe('item matches', () => {
    const items = [
      { productId: 1, quantity: 5, unitCost: 40 },
      { productId: 2, quantity: 3, unitCost: 10 },
    ];
    const upsertedPairs = () =>
      prisma.supplierItemMatch.upsert.mock.calls.map(([args]) => ({
        where: args.where,
        productId: args.update.productId,
        createdWith: args.create,
      }));

    beforeEach(() => {
      prisma.supplier.findUnique.mockResolvedValue({ id: 7 });
      prisma.product.findMany.mockResolvedValue([{ id: 1 }, { id: 2 }]);
      prisma.receipt.create.mockResolvedValue({ id: 5 });
      prisma.receipt.updateMany.mockResolvedValue({ count: 1 });
      prisma.receipt.findUniqueOrThrow.mockResolvedValue({ id: 5 });
    });

    it('AC-28: create runs in one transaction and upserts a pair per Item No for the receipt supplier', async () => {
      await service.create({
        supplierId: 7,
        items,
        itemMatches: [
          { itemNo: '028004921', productId: 1 },
          { itemNo: '028038204', productId: 1 },
          { itemNo: 'B-2', productId: 2 },
        ],
      });

      expect(prisma.$transaction).toHaveBeenCalled();
      expect(prisma.receipt.create).toHaveBeenCalledTimes(1);
      expect(upsertedPairs()).toEqual([
        {
          where: { supplierId_itemNo: { supplierId: 7, itemNo: '028004921' } },
          productId: 1,
          createdWith: { supplierId: 7, itemNo: '028004921', productId: 1 },
        },
        {
          where: { supplierId_itemNo: { supplierId: 7, itemNo: '028038204' } },
          productId: 1,
          createdWith: { supplierId: 7, itemNo: '028038204', productId: 1 },
        },
        {
          where: { supplierId_itemNo: { supplierId: 7, itemNo: 'B-2' } },
          productId: 2,
          createdWith: { supplierId: 7, itemNo: 'B-2', productId: 2 },
        },
      ]);
    });

    it('AC-28: update upserts the pairs for the supplier of the saved receipt', async () => {
      await service.update(5, { supplierId: 7, items, itemMatches: [{ itemNo: 'A-1', productId: 2 }] });

      expect(prisma.$transaction).toHaveBeenCalled();
      expect(upsertedPairs()).toEqual([
        {
          where: { supplierId_itemNo: { supplierId: 7, itemNo: 'A-1' } },
          productId: 2,
          createdWith: { supplierId: 7, itemNo: 'A-1', productId: 2 },
        },
      ]);
    });

    it('AC-28: a receipt without a supplier writes no pairs', async () => {
      await service.create({ supplierId: null, items, itemMatches: [{ itemNo: 'A-1', productId: 1 }] });
      await service.update(5, { items, itemMatches: [{ itemNo: 'A-1', productId: 1 }] });

      expect(prisma.supplierItemMatch.upsert).not.toHaveBeenCalled();
      expect(prisma.receipt.create).toHaveBeenCalledTimes(1);
    });

    it('AC-28: rejects a pair whose product is not among the items, and saves nothing', async () => {
      const itemMatches = [{ itemNo: 'A-1', productId: 3 }];

      await expect(service.create({ supplierId: 7, items, itemMatches })).rejects.toThrow(
        new BadRequestException("Товар з пам'яті зіставлень не входить у прихід"),
      );
      await expect(service.update(5, { supplierId: 7, items, itemMatches })).rejects.toThrow(BadRequestException);

      expect(prisma.receipt.create).not.toHaveBeenCalled();
      expect(prisma.receipt.updateMany).not.toHaveBeenCalled();
      expect(prisma.supplierItemMatch.upsert).not.toHaveBeenCalled();
    });

    it('AC-28: an error while writing a pair rejects the save with that error', async () => {
      prisma.supplierItemMatch.upsert.mockRejectedValue(new Error('db down'));

      await expect(
        service.create({ supplierId: 7, items, itemMatches: [{ itemNo: 'A-1', productId: 1 }] }),
      ).rejects.toThrow('db down');
    });

    it('without itemMatches nothing is written to the memory', async () => {
      await service.create({ supplierId: 7, items });
      await service.update(5, { supplierId: 7, items, itemMatches: [] });

      expect(prisma.supplierItemMatch.upsert).not.toHaveBeenCalled();
    });
  });

  describe('assertActiveSupplier', () => {
    it('passes for an active supplier', async () => {
      prisma.supplier.findUnique.mockResolvedValue({ id: 3, isActive: true });
      await expect(service.assertActiveSupplier(3)).resolves.toBeUndefined();
      expect(prisma.supplier.findUnique).toHaveBeenCalledWith({ where: { id: 3 } });
    });

    it('rejects an archived supplier with 400', async () => {
      prisma.supplier.findUnique.mockResolvedValue({ id: 3, isActive: false });
      const error = await service.assertActiveSupplier(3).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(BadRequestException);
      expect((error as BadRequestException).message).toBe('Виберіть постачальника');
    });

    it('rejects a missing supplier with 400', async () => {
      prisma.supplier.findUnique.mockResolvedValue(null);
      const error = await service.assertActiveSupplier(99).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(BadRequestException);
      expect((error as BadRequestException).message).toBe('Виберіть постачальника');
    });
  });
});
