import { BadRequestException, Logger, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { FiscalService } from './fiscal.service.js';
import { SalesService } from './sales.service.js';

const soap = {
  id: 1,
  name: 'Soap',
  stock: 5,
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

  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    prisma = createPrismaMock();
    fiscal = { fiscalize: vi.fn().mockResolvedValue({ status: 'SKIPPED', fiscalId: null }) };
    service = new SalesService(prisma as unknown as PrismaService, fiscal as unknown as FiscalService);
  });

  describe('create', () => {
    const dto = { items: [{ productId: 1, quantity: 2 }], paymentMethod: 'CASH' as const };

    it('saves the sale with decimal totals, item prices and cost at the moment of sale', async () => {
      await service.create(dto);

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
          discount: new Prisma.Decimal(0),
          unitCost: soap.purchasePrice,
        },
      ]);
    });

    it('stores the whole discount on each line', async () => {
      await service.create({
        items: [{ productId: 1, quantity: 2, discountPercent: 10 }],
        paymentMethod: 'CASH',
        discount: 5,
      });

      const { data } = prisma.sale.create.mock.calls[0][0];
      // 10% of 100.00 on the line, then 5.00 off the receipt
      expect(data.items.create[0].discount.toFixed(2)).toBe('15.00');
      expect(data.discount.toFixed(2)).toBe('15.00');
      expect(data.total.toFixed(2)).toBe('85.00');
    });

    it('decreases stock only if enough is left, and writes a SALE movement', async () => {
      await service.create(dto);

      expect(prisma.product.updateMany).toHaveBeenCalledWith({
        where: { id: 1, stock: { gte: 2 } },
        data: { stock: { decrement: 2 } },
      });
      expect(prisma.stockMovement.create).toHaveBeenCalledWith({
        data: { productId: 1, type: 'SALE', quantity: -2, saleId: 100 },
      });
    });

    it('links the customer by phone', async () => {
      await service.create({ ...dto, customerPhone: '+380501234567' });

      expect(prisma.customer.upsert).toHaveBeenCalledWith({
        where: { phone: '+380501234567' },
        update: {},
        create: { phone: '+380501234567' },
      });
      expect(prisma.sale.create.mock.calls[0][0].data.customerId).toBe(9);
    });

    it('applies a percent discount from the request', async () => {
      await service.create({ ...dto, discountPercent: 10 });

      const { data } = prisma.sale.create.mock.calls[0][0];
      expect(data.discount.toFixed(2)).toBe('10.00');
      expect(data.total.toFixed(2)).toBe('90.00');
    });

    it('rejects an amount and a percent discount together', async () => {
      await expect(service.create({ ...dto, discount: 5, discountPercent: 5 })).rejects.toThrow(BadRequestException);
      expect(prisma.sale.create).not.toHaveBeenCalled();
    });

    it('fails when stock changed during checkout (another sale took it)', async () => {
      prisma.product.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.create(dto)).rejects.toThrow(BadRequestException);
      expect(fiscal.fiscalize).not.toHaveBeenCalled();
    });

    it('stores the fiscal result after the transaction', async () => {
      fiscal.fiscalize.mockResolvedValue({ status: 'FISCALIZED', fiscalId: 'FN-1' });

      const sale = await service.create(dto);

      expect(fiscal.fiscalize).toHaveBeenCalledWith({ id: 100 });
      expect(sale).toMatchObject({ id: 100, fiscalStatus: 'FISCALIZED', fiscalId: 'FN-1' });
    });

    it('keeps the sale and marks it FAILED when PRRO is down', async () => {
      fiscal.fiscalize.mockRejectedValue(new Error('PRRO timeout'));

      const sale = await service.create(dto);

      expect(sale).toMatchObject({ id: 100, fiscalStatus: 'FAILED' });
    });
  });

  describe('list', () => {
    it('filters by date only for the given bounds', async () => {
      await service.list('2026-11-01');

      const { where } = prisma.sale.findMany.mock.calls[0][0];
      expect(where.createdAt).toEqual({ gte: new Date('2026-11-01') });
    });
  });

  describe('get', () => {
    it('throws 404 for an unknown sale', async () => {
      prisma.sale.findUnique.mockResolvedValue(null);

      await expect(service.get(5)).rejects.toThrow(NotFoundException);
    });
  });
});
