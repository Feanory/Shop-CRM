import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { ProductsService } from './products.service.js';

function createPrismaMock() {
  const prisma = {
    product: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    stockMovement: {
      create: vi.fn(),
    },
    // Runs the callback with the same mock, as if it were the transaction client.
    $transaction: vi.fn((callback: (tx: unknown) => unknown) => callback(prisma)),
  };
  return prisma;
}

describe('ProductsService', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let service: ProductsService;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new ProductsService(prisma as unknown as PrismaService);
  });

  it('list: searches active products sorted by name', async () => {
    prisma.product.findMany.mockResolvedValue([]);

    await service.list('rose');

    const args = prisma.product.findMany.mock.calls[0][0];
    expect(args.where.isActive).toBe(true);
    expect(args.where.OR).toHaveLength(5);
    expect(args.orderBy).toEqual({ name: 'asc' });
    expect(args.take).toBe(200);
  });

  it('get: returns the product', async () => {
    prisma.product.findUnique.mockResolvedValue({ id: 1 });

    await expect(service.get(1)).resolves.toEqual({ id: 1 });
  });

  it('get: throws 404 when the product does not exist', async () => {
    prisma.product.findUnique.mockResolvedValue(null);

    await expect(service.get(1)).rejects.toThrow(NotFoundException);
  });

  it('findByBarcode: throws 404 for an unknown barcode', async () => {
    prisma.product.findUnique.mockResolvedValue(null);

    await expect(service.findByBarcode('123')).rejects.toThrow('No product with barcode 123');
    expect(prisma.product.findUnique).toHaveBeenCalledWith({ where: { barcode: '123' } });
  });

  it('create: stores scent notes normalized', async () => {
    await service.create({ sku: 'A1', name: 'Rose oil', retailPrice: 100, scentNotes: [' Rose '] });

    expect(prisma.product.create).toHaveBeenCalledWith({
      data: { sku: 'A1', name: 'Rose oil', retailPrice: 100, scentNotes: ['rose'] },
    });
  });

  it('update: normalizes scent notes only when they are sent', async () => {
    await service.update(1, { name: 'New name' });
    await service.update(1, { scentNotes: ['Amber'] });

    expect(prisma.product.update).toHaveBeenNthCalledWith(1, { where: { id: 1 }, data: { name: 'New name' } });
    expect(prisma.product.update).toHaveBeenNthCalledWith(2, { where: { id: 1 }, data: { scentNotes: ['amber'] } });
  });

  it('receive: adds stock and writes a RECEIPT movement for each item', async () => {
    const result = await service.receive({
      supplierId: 7,
      note: 'invoice 42',
      items: [
        { productId: 1, quantity: 5, unitCost: 40 },
        { productId: 2, quantity: 3 },
      ],
    });

    expect(result).toEqual({ received: 2 });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.product.update).toHaveBeenNthCalledWith(1, {
      where: { id: 1 },
      data: { stock: { increment: 5 }, purchasePrice: 40 },
    });
    // No unitCost: purchase price stays as it was.
    expect(prisma.product.update).toHaveBeenNthCalledWith(2, {
      where: { id: 2 },
      data: { stock: { increment: 3 } },
    });
    expect(prisma.stockMovement.create).toHaveBeenCalledTimes(2);
    expect(prisma.stockMovement.create).toHaveBeenNthCalledWith(1, {
      data: { productId: 1, type: 'RECEIPT', quantity: 5, unitCost: 40, supplierId: 7, note: 'invoice 42' },
    });
  });
});
