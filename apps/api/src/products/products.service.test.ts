import { beforeEach, describe, expect, it, vi } from 'vitest';
import { expectCoded } from '../test/expect-coded.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { ReceiptsService } from '../receipts/receipts.service.js';
import { ProductsService } from './products.service.js';

function createPrismaMock() {
  const prisma = {
    product: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      count: vi.fn(),
      groupBy: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      fields: { minStock: { name: 'minStock' } },
    },
    productTypeTranslation: { upsert: vi.fn() },
    stockMovement: {
      create: vi.fn(),
      findMany: vi.fn(),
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

describe('ProductsService', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let service: ProductsService;
  const receipts = { quickReceive: vi.fn() };

  beforeEach(() => {
    prisma = createPrismaMock();
    receipts.quickReceive.mockReset();
    service = new ProductsService(prisma as unknown as PrismaService, receipts as unknown as ReceiptsService);
  });

  it('list: returns the first page of active products sorted by name by default', async () => {
    prisma.product.findMany.mockResolvedValue([{ id: 1 }]);
    prisma.product.count.mockResolvedValue(120);

    const result = await service.list();

    expect(result).toEqual({ items: [{ id: 1 }], total: 120, page: 1, pageSize: 50 });
    const args = prisma.product.findMany.mock.calls[0][0];
    expect(args.where).toEqual({ isActive: true });
    expect(args.orderBy).toEqual([{ name: 'asc' }, { id: 'asc' }]);
    expect(args).toMatchObject({ skip: 0, take: 50 });
    expect(prisma.product.count).toHaveBeenCalledWith({ where: { isActive: true } });
  });

  it('list: applies filters, sort and paging', async () => {
    prisma.product.findMany.mockResolvedValue([]);
    prisma.product.count.mockResolvedValue(0);

    await service.list({ brand: 'BBW', sort: 'stock', order: 'desc', page: 3, pageSize: 20 });

    const args = prisma.product.findMany.mock.calls[0][0];
    expect(args.where).toEqual({ AND: [{ isActive: true }, { brand: 'BBW' }] });
    expect(args.orderBy).toEqual([{ stock: 'desc' }, { id: 'asc' }]);
    expect(args).toMatchObject({ skip: 40, take: 20 });
  });

  it('filterOptions: returns brands and categories with counts', async () => {
    prisma.product.groupBy
      .mockResolvedValueOnce([{ brand: 'BBW', _count: 793 }])
      .mockResolvedValueOnce([{ category: 'gel', _count: 109 }]);

    await expect(service.filterOptions()).resolves.toEqual({
      brands: [{ value: 'BBW', count: 793 }],
      categories: [{ value: 'gel', count: 109 }],
    });
  });

  it('movements: returns the history of an existing product', async () => {
    prisma.product.findUnique.mockResolvedValue({ id: 1 });
    prisma.stockMovement.findMany.mockResolvedValue([{ id: 9 }]);

    await expect(service.movements(1)).resolves.toEqual([{ id: 9 }]);
    expect(prisma.stockMovement.findMany.mock.calls[0][0].where).toEqual({ productId: 1 });
  });

  it('writeOff: decreases stock and logs a negative WRITE_OFF at purchase price', async () => {
    prisma.product.findUnique.mockResolvedValue({ id: 1, stock: 5, purchasePrice: '30.00' });
    prisma.product.updateMany.mockResolvedValue({ count: 1 });
    prisma.product.findUniqueOrThrow.mockResolvedValue({ id: 1, stock: 3 });

    const product = await service.writeOff(1, { quantity: 2, reason: 'Брак' });

    expect(product).toEqual({ id: 1, stock: 3 });
    expect(prisma.product.updateMany).toHaveBeenCalledWith({
      where: { id: 1, stock: { gte: 2 } },
      data: { stock: { decrement: 2 } },
    });
    expect(prisma.stockMovement.create).toHaveBeenCalledWith({
      data: { productId: 1, type: 'WRITE_OFF', quantity: -2, unitCost: '30.00', note: 'Брак' },
    });
  });

  it('writeOff: refuses to write off more than in stock', async () => {
    prisma.product.findUnique.mockResolvedValue({ id: 1, stock: 1, purchasePrice: '30.00' });
    prisma.product.updateMany.mockResolvedValue({ count: 0 });

    await expectCoded(() => service.writeOff(1, { quantity: 2, reason: 'Брак' }), 'NOT_ENOUGH_STOCK', { stock: 1 });
    expect(prisma.stockMovement.create).not.toHaveBeenCalled();
  });

  it('writeOff: 404 for an unknown product', async () => {
    prisma.product.findUnique.mockResolvedValue(null);

    await expectCoded(() => service.writeOff(1, { quantity: 1, reason: 'x' }), 'PRODUCT_NOT_FOUND', { id: 1 });
  });

  it('AC-22: inventory: sets the counted stock and logs the difference with the stored note "Інвентаризація"', async () => {
    prisma.product.findUnique.mockResolvedValue({ id: 1, stock: 5, purchasePrice: '30.00' });
    prisma.product.updateMany.mockResolvedValue({ count: 1 });
    prisma.product.findUniqueOrThrow.mockResolvedValue({ id: 1, stock: 3 });

    await service.inventory(1, { actualStock: 3 });

    expect(prisma.product.updateMany).toHaveBeenCalledWith({ where: { id: 1, stock: 5 }, data: { stock: 3 } });
    expect(prisma.stockMovement.create).toHaveBeenCalledWith({
      data: { productId: 1, type: 'ADJUSTMENT', quantity: -2, unitCost: '30.00', note: 'Інвентаризація' },
    });
  });

  it('inventory: does nothing when the count matches', async () => {
    prisma.product.findUnique.mockResolvedValue({ id: 1, stock: 5 });

    await expect(service.inventory(1, { actualStock: 5 })).resolves.toEqual({ id: 1, stock: 5 });
    expect(prisma.product.updateMany).not.toHaveBeenCalled();
    expect(prisma.stockMovement.create).not.toHaveBeenCalled();
  });

  it('inventory: fails when stock changed during the count', async () => {
    prisma.product.findUnique.mockResolvedValue({ id: 1, stock: 5 });
    prisma.product.updateMany.mockResolvedValue({ count: 0 });

    await expectCoded(() => service.inventory(1, { actualStock: 3 }), 'STOCK_CHANGED_RETRY');
  });

  it('get: returns the product', async () => {
    prisma.product.findUnique.mockResolvedValue({ id: 1 });

    await expect(service.get(1)).resolves.toEqual({ id: 1 });
  });

  it('get: throws 404 when the product does not exist', async () => {
    prisma.product.findUnique.mockResolvedValue(null);

    await expectCoded(() => service.get(1), 'PRODUCT_NOT_FOUND', { id: 1 });
  });

  it('findByBarcode: throws 404 for an unknown barcode', async () => {
    prisma.product.findUnique.mockResolvedValue(null);

    await expectCoded(() => service.findByBarcode('123'), 'BARCODE_NOT_FOUND', { barcode: '123' });
    expect(prisma.product.findUnique).toHaveBeenCalledWith({ where: { barcode: '123' } });
  });

  it('create: stores scent notes normalized', async () => {
    await service.create({ sku: 'A1', name: 'Rose oil', retailPrice: 100, scentNotes: [' Rose '] });

    expect(prisma.product.create).toHaveBeenCalledWith({
      data: { sku: 'A1', name: 'Rose oil', retailPrice: 100, scentNotes: ['rose'] },
    });
  });

  it('AC-26: create strips invoiceLine before product.create and remembers the translation in the same transaction', async () => {
    prisma.product.create.mockResolvedValue({ id: 5 });

    await service.create({
      sku: 'A1',
      name: 'Санітайзер Mahogany Teakwood',
      retailPrice: 100,
      invoiceLine: { type: ' PocketBac  Hand Sanitizer ', scent: 'Mahogany Teakwood' },
    });

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    const data = prisma.product.create.mock.calls[0][0].data;
    expect(data).not.toHaveProperty('invoiceLine');
    expect(data).toMatchObject({ sku: 'A1', name: 'Санітайзер Mahogany Teakwood' });
    expect(prisma.productTypeTranslation.upsert).toHaveBeenCalledTimes(1);
    const args = prisma.productTypeTranslation.upsert.mock.calls[0][0];
    expect(args.where).toEqual({ source: 'pocketbac hand sanitizer' });
    expect(args.create).toEqual({ source: 'pocketbac hand sanitizer', target: 'Санітайзер' });
    expect(args.update).toEqual({ target: 'Санітайзер' });
  });

  it('AC-26: create leaves the translation memory alone when the name does not end with the scent', async () => {
    prisma.product.create.mockResolvedValue({ id: 5 });

    await service.create({
      sku: 'A1',
      name: 'Санітайзер',
      retailPrice: 100,
      invoiceLine: { type: 'Hand Sanitizer', scent: 'Mahogany Teakwood' },
    });

    expect(prisma.product.create.mock.calls[0][0].data).not.toHaveProperty('invoiceLine');
    expect(prisma.productTypeTranslation.upsert).not.toHaveBeenCalled();
  });

  it('create without invoiceLine does not touch the translation memory', async () => {
    await service.create({ sku: 'A1', name: 'Rose oil', retailPrice: 100 });

    expect(prisma.productTypeTranslation.upsert).not.toHaveBeenCalled();
  });

  it('update: 404 for an unknown product', async () => {
    prisma.product.findUnique.mockResolvedValue(null);

    await expectCoded(() => service.update(1, { name: 'x' }), 'PRODUCT_NOT_FOUND', { id: 1 });
    expect(prisma.product.update).not.toHaveBeenCalled();
  });

  it('update: normalizes scent notes only when they are sent', async () => {
    prisma.product.findUnique.mockResolvedValue({ id: 1 });
    await service.update(1, { name: 'New name' });
    await service.update(1, { scentNotes: ['Amber'] });

    expect(prisma.product.update).toHaveBeenNthCalledWith(1, { where: { id: 1 }, data: { name: 'New name' } });
    expect(prisma.product.update).toHaveBeenNthCalledWith(2, { where: { id: 1 }, data: { scentNotes: ['amber'] } });
  });

  it('receive: hands the quick receipt to the receipts service', async () => {
    receipts.quickReceive.mockResolvedValue({ received: 1, receiptId: 8 });
    const dto = { supplierId: 7, note: 'invoice 42', items: [{ productId: 1, quantity: 5, unitCost: 40 }] };

    await expect(service.receive(dto)).resolves.toEqual({ received: 1, receiptId: 8 });
    expect(receipts.quickReceive).toHaveBeenCalledWith(dto);
  });
});
