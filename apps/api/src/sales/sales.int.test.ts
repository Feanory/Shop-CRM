import { BadRequestException, Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { createTestPrisma, truncateAllTables } from '../test/test-database.js';
import { FiscalService } from './fiscal.service.js';
import { SaleReturnsService } from './sale-returns.service.js';
import { SalesService } from './sales.service.js';

describe('SalesService (PostgreSQL)', () => {
  let prisma: PrismaService;
  let service: SalesService;
  let returnsService: SaleReturnsService;

  const createSoap = (stock: number) =>
    prisma.product.create({
      data: { sku: 'SOAP-1', name: 'Soap', retailPrice: '50.00', purchasePrice: '30.00', stock },
    });

  beforeAll(async () => {
    prisma = createTestPrisma();
    await prisma.$connect();
    // No Checkbox key: every sale is saved with fiscal status SKIPPED.
    const config = { get: () => undefined } as unknown as ConfigService;
    const fiscal = new FiscalService(config);
    service = new SalesService(prisma, fiscal);
    returnsService = new SaleReturnsService(prisma, fiscal);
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

    const sale = await service.create({ items: [{ productId: soap.id, quantity: 2 }], paymentMethod: 'CASH' }, null);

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

    const results = await Promise.allSettled([service.create(dto, null), service.create(dto, null)]);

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
      }, null),
    ).rejects.toBeInstanceOf(BadRequestException);

    const product = await prisma.product.findUniqueOrThrow({ where: { id: soap.id } });
    expect(product.stock).toBe(1);
    expect(await prisma.sale.count()).toBe(0);
    expect(await prisma.saleItem.count()).toBe(0);
    expect(await prisma.stockMovement.count()).toBe(0);
    expect(await prisma.customer.count()).toBe(0);
  });

  describe('list by Kyiv day', () => {
    const createSaleAt = (createdAt: string) =>
      prisma.sale.create({
        data: { subtotal: '10.00', total: '10.00', paymentMethod: 'CASH', source: 'IMPORT', createdAt: new Date(createdAt) },
      });

    it('AC-1: a sale at 23:30 Kyiv time (21:30Z) belongs to its own day, not the next one', async () => {
      const sale = await createSaleAt('2026-12-01T21:30:00.000Z');
      const nextDaySale = await createSaleAt('2026-12-01T22:30:00.000Z'); // already 2 Dec in Kyiv

      const sameDay = await service.list('2026-12-01');
      const nextDay = await service.list('2026-12-02');

      expect(sameDay.map((item) => item.id)).toEqual([sale.id]);
      expect(nextDay.map((item) => item.id)).toEqual([nextDaySale.id]);
    });

    it('AC-1: a sale at 00:30 Kyiv time on 2 Dec (22:30Z on 1 Dec) is listed for 2 Dec only', async () => {
      const sale = await createSaleAt('2026-12-01T22:30:00.000Z');

      const nextDay = await service.list('2026-12-02');
      const previousDay = await service.list('2026-12-01');

      expect(nextDay.map((item) => item.id)).toEqual([sale.id]);
      expect(previousDay).toEqual([]);
    });

    it('AC-1: lists the day newest first as SaleListItem with money strings', async () => {
      const older = await createSaleAt('2026-12-01T08:00:00.000Z');
      const newer = await createSaleAt('2026-12-01T09:00:00.000Z');

      const result = await service.list('2026-12-01');

      expect(result.map((item) => item.id)).toEqual([newer.id, older.id]);
      expect(result[0]).toMatchObject({ source: 'IMPORT', total: '10.00', paymentMethod: 'CASH', returnStatus: 'NONE' });
    });
  });

  describe('author of a sale and of a return', () => {
    const createUser = (name: string, options: { isActive?: boolean } = {}) =>
      prisma.user.create({
        data: {
          login: name.toLowerCase(),
          name,
          nameKey: name.toLowerCase(),
          passwordHash: 'x',
          role: 'SELLER',
          isActive: options.isActive ?? true,
        },
      });

    it('AC-17: a sale made by Олена stores her id and shows sellerName in list and detail', async () => {
      const soap = await createSoap(5);
      const olena = await createUser('Олена');

      const sale = await service.create(
        { items: [{ productId: soap.id, quantity: 1 }], paymentMethod: 'CASH' },
        olena.id,
      );

      const saved = await prisma.sale.findUniqueOrThrow({ where: { id: sale.id } });
      expect(saved.userId).toBe(olena.id);
      const detail = await service.get(sale.id);
      expect(detail.sellerName).toBe('Олена');
      const list = await service.list();
      expect(list.find((item) => item.id === sale.id)?.sellerName).toBe('Олена');
    });

    it('AC-18: a return by Іван shows userName Іван while sellerName stays Олена', async () => {
      const soap = await createSoap(5);
      const olena = await createUser('Олена');
      const ivan = await createUser('Іван');
      const sale = await service.create(
        { items: [{ productId: soap.id, quantity: 2 }], paymentMethod: 'CASH' },
        olena.id,
      );
      const saleItem = await prisma.saleItem.findFirstOrThrow({ where: { saleId: sale.id } });

      const created = await returnsService.create(sale.id, { items: [{ saleItemId: saleItem.id, quantity: 1 }] }, ivan.id);

      expect(created.userName).toBe('Іван');
      const savedReturn = await prisma.saleReturn.findUniqueOrThrow({ where: { id: created.id } });
      expect(savedReturn.userId).toBe(ivan.id);
      const detail = await service.get(sale.id);
      expect(detail.sellerName).toBe('Олена');
      expect(detail.returns).toHaveLength(1);
      expect(detail.returns[0].userName).toBe('Іван');
      expect(await prisma.stockMovement.count({ where: { type: 'RETURN', returnId: created.id } })).toBe(1);
    });

    it('AC-19: a sale and a return without an author give null names', async () => {
      const soap = await createSoap(5);
      const sale = await prisma.sale.create({
        data: {
          source: 'POS',
          subtotal: '50.00',
          total: '50.00',
          paymentMethod: 'CASH',
          items: { create: [{ productId: soap.id, quantity: 1, price: '50.00', unitCost: '30.00', discount: '0.00' }] },
        },
        include: { items: true },
      });
      await prisma.saleReturn.create({
        data: {
          saleId: sale.id,
          total: '50.00',
          paymentMethod: 'CASH',
          items: { create: [{ saleItemId: sale.items[0].id, quantity: 1, amount: '50.00', unitCost: '30.00' }] },
        },
      });

      const detail = await service.get(sale.id);

      expect(detail.sellerName).toBeNull();
      expect(detail.returns[0].userName).toBeNull();
      const list = await service.list();
      expect(list.find((item) => item.id === sale.id)?.sellerName).toBeNull();
    });

    it('AC-20: a disabled author keeps the name on their sale and return', async () => {
      const soap = await createSoap(5);
      const olena = await createUser('Олена');
      const sale = await service.create(
        { items: [{ productId: soap.id, quantity: 2 }], paymentMethod: 'CASH' },
        olena.id,
      );
      const saleItem = await prisma.saleItem.findFirstOrThrow({ where: { saleId: sale.id } });
      await returnsService.create(sale.id, { items: [{ saleItemId: saleItem.id, quantity: 1 }] }, olena.id);
      await prisma.user.update({ where: { id: olena.id }, data: { isActive: false } });

      const detail = await service.get(sale.id);

      expect(detail.sellerName).toBe('Олена');
      expect(detail.returns[0].userName).toBe('Олена');
    });
  });
});
