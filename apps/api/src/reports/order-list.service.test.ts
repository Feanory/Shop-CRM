import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { OrderListService } from './order-list.service.js';

const NOW = new Date('2026-12-03T12:00:00.000Z');

const setup = (soldRows: { productId: number; quantity: number }[], products: object[]) => {
  const prisma = {
    $queryRaw: vi.fn().mockResolvedValue(soldRows),
    product: { findMany: vi.fn().mockResolvedValue(products) },
  };
  return { prisma, service: new OrderListService(prisma as unknown as PrismaService) };
};

const product = (id: number, stock: number, minStock = 0, purchasePrice = '120.00', brand: string | null = null) => ({
  id,
  sku: `S-${id}`,
  name: `Товар ${id}`,
  brand,
  stock,
  minStock,
  purchasePrice,
});

describe('OrderListService', () => {
  it('clamps sold to 0 when returns exceed sales', async () => {
    const { service } = setup([{ productId: 1, quantity: -3 }], [product(1, 1, 3)]);

    const list = await service.orderList(14, undefined, NOW);

    expect(list.items).toHaveLength(1);
    expect(list.items[0].sold).toBe(0);
    expect(list.items[0].order).toBe(2);
  });

  it('leaves out products that need nothing', async () => {
    const { service } = setup(
      [
        { productId: 1, quantity: 30 },
        { productId: 2, quantity: 30 },
      ],
      [product(1, 14), product(2, 4)],
    );

    const list = await service.orderList(14, undefined, NOW);

    expect(list.items.map((row) => row.productId)).toEqual([2]);
    expect(list.total).toBe('1200.00');
  });

  it('passes days and brand through to the result and queries only active products by brand', async () => {
    const { prisma, service } = setup([{ productId: 1, quantity: 30 }], [product(1, 4, 0, '120.00', 'Kallos')]);

    const list = await service.orderList(7, 'kallos', NOW);

    expect(list.days).toBe(7);
    expect(list.brand).toBe('kallos');
    expect(list.items[0].order).toBe(3);
    const where = prisma.product.findMany.mock.calls[0][0].where;
    expect(where.isActive).toBe(true);
    expect(where.brand).toEqual({ equals: 'kallos', mode: 'insensitive' });
  });

  it('defaults to 14 days and a null brand', async () => {
    const { service } = setup([], []);

    expect(await service.orderList(undefined, undefined, NOW)).toEqual({
      days: 14,
      brand: null,
      items: [],
      total: null,
    });
  });
});
