import { BadRequestException, Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { createTestPrisma, truncateAllTables } from '../test/test-database.js';
import { FiscalService } from './fiscal.service.js';
import { SalesService } from './sales.service.js';

describe('SalesService (PostgreSQL)', () => {
  let prisma: PrismaService;
  let service: SalesService;

  const createSoap = (stock: number) =>
    prisma.product.create({
      data: { sku: 'SOAP-1', name: 'Soap', retailPrice: '50.00', purchasePrice: '30.00', stock },
    });

  beforeAll(async () => {
    prisma = createTestPrisma();
    await prisma.$connect();
    // No Checkbox key: every sale is saved with fiscal status SKIPPED.
    const config = { get: () => undefined } as unknown as ConfigService;
    service = new SalesService(prisma, new FiscalService(config));
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
    await truncateAllTables(prisma);
  });

  it('decreases stock and writes a SALE movement with the sale totals', async () => {
    const soap = await createSoap(5);

    const sale = await service.create({ items: [{ productId: soap.id, quantity: 2 }], paymentMethod: 'CASH' });

    const product = await prisma.product.findUniqueOrThrow({ where: { id: soap.id } });
    expect(product.stock).toBe(3);

    const saved = await prisma.sale.findUniqueOrThrow({ where: { id: sale.id }, include: { items: true } });
    expect(saved.subtotal.toFixed(2)).toBe('100.00');
    expect(saved.discount.toFixed(2)).toBe('0.00');
    expect(saved.total.toFixed(2)).toBe('100.00');
    expect(saved.fiscalStatus).toBe('SKIPPED');
    expect(saved.items).toHaveLength(1);
    expect(saved.items[0].quantity).toBe(2);
    expect(saved.items[0].price.toFixed(2)).toBe('50.00');
    expect(saved.items[0].unitCost.toFixed(2)).toBe('30.00');

    const movements = await prisma.stockMovement.findMany({ where: { productId: soap.id } });
    expect(movements).toHaveLength(1);
    expect(movements[0]).toMatchObject({ type: 'SALE', quantity: -2, saleId: sale.id });
  });

  it('lets only one of two concurrent sales take the last item', async () => {
    const soap = await createSoap(1);
    const dto = { items: [{ productId: soap.id, quantity: 1 }], paymentMethod: 'CASH' as const };

    const results = await Promise.allSettled([service.create(dto), service.create(dto)]);

    const fulfilled = results.filter((result) => result.status === 'fulfilled');
    const rejected = results.filter((result) => result.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(BadRequestException);

    const product = await prisma.product.findUniqueOrThrow({ where: { id: soap.id } });
    expect(product.stock).toBe(0);
    expect(await prisma.sale.count()).toBe(1);
    expect(await prisma.saleItem.count()).toBe(1);
    expect(await prisma.stockMovement.count()).toBe(1);
  });

  it('rejects a sale over the stock and writes nothing', async () => {
    const soap = await createSoap(1);

    await expect(
      service.create({
        items: [{ productId: soap.id, quantity: 2 }],
        paymentMethod: 'CARD',
        customerPhone: '+380501112233',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    const product = await prisma.product.findUniqueOrThrow({ where: { id: soap.id } });
    expect(product.stock).toBe(1);
    expect(await prisma.sale.count()).toBe(0);
    expect(await prisma.saleItem.count()).toBe(0);
    expect(await prisma.stockMovement.count()).toBe(0);
    expect(await prisma.customer.count()).toBe(0);
  });
});
