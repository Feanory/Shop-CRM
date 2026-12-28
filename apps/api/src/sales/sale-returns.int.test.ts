import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../app.module.js';
import { configureApp } from '../app-setup.js';
import { SESSION_COOKIE } from '../auth/session-cookie.js';
import { SessionsService } from '../auth/sessions.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { expectCoded } from '../test/expect-coded.js';
import { createTestPrisma, truncateAllTables } from '../test/test-database.js';
import { asReporter, createFakeReporter } from '../test/fake-reporter.js';
import type { FiscalService } from './fiscal.service.js';
import { SaleReturnsService } from './sale-returns.service.js';

type Source = 'POS' | 'IMPORT' | 'HOROSHOP';
type Payment = 'CASH' | 'CARD';
type FiscalState = 'PENDING' | 'FISCALIZED' | 'FAILED' | 'SKIPPED';

interface LineSeed {
  sku: string;
  name: string;
  price: string;
  quantity: number;
  discount?: string;
  stock: number;
  isActive?: boolean;
}

describe('SaleReturnsService (PostgreSQL)', () => {
  let prisma: PrismaService;
  let service: SaleReturnsService;
  let fiscalizeReturn: ReturnType<typeof vi.fn>;

  const createSale = async (
    lines: LineSeed[],
    options: { source?: Source; paymentMethod?: Payment; fiscalStatus?: FiscalState } = {},
  ) => {
    const itemsData: {
      productId: number;
      quantity: number;
      price: string;
      basePrice: string;
      unitCost: string;
      discount: string;
    }[] = [];
    const products = [];
    for (const line of lines) {
      const product = await prisma.product.create({
        data: {
          sku: line.sku,
          name: line.name,
          retailPrice: line.price,
          purchasePrice: '80.00',
          stock: line.stock,
          isActive: line.isActive ?? true,
        },
      });
      products.push(product);
      itemsData.push({
        productId: product.id,
        quantity: line.quantity,
        price: line.price,
        basePrice: line.price,
        unitCost: '80.00',
        discount: line.discount ?? '0.00',
      });
    }
    const total = lines.reduce(
      (sum, line) => sum + Number(line.price) * line.quantity - Number(line.discount ?? '0'),
      0,
    );
    const sale = await prisma.sale.create({
      data: {
        source: options.source ?? 'POS',
        subtotal: total.toFixed(2),
        total: total.toFixed(2),
        paymentMethod: options.paymentMethod ?? 'CARD',
        fiscalStatus: options.fiscalStatus ?? 'FISCALIZED',
        items: { create: itemsData },
      },
      include: { items: true },
    });
    return { sale, items: sale.items, products };
  };

  const countWrites = async () => ({
    returns: await prisma.saleReturn.count(),
    returnItems: await prisma.saleReturnItem.count(),
    movements: await prisma.stockMovement.count(),
  });

  beforeAll(async () => {
    prisma = createTestPrisma();
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await truncateAllTables(prisma);
    fiscalizeReturn = vi.fn().mockResolvedValue({ status: 'SKIPPED', fiscalId: null });
    service = new SaleReturnsService(
      prisma,
      { fiscalizeReturn } as unknown as FiscalService,
      asReporter(createFakeReporter()),
    );
  });

  it('AC-4: full return refunds 300.00 by card, stock 5 -> 7, RETURN movement +2 with sale link', async () => {
    const { sale, items, products } = await createSale([
      { sku: 'CREAM', name: 'Крем', price: '150.00', quantity: 2, stock: 5 },
    ]);

    const result = await service.create(sale.id, { items: [{ saleItemId: items[0].id, quantity: 2 }] }, null);

    expect(result.saleId).toBe(sale.id);
    expect(Number(result.total).toFixed(2)).toBe('300.00');
    expect(result.paymentMethod).toBe('CARD');
    expect(result.fiscalStatus).toBe('SKIPPED');
    expect(result.items).toHaveLength(1);
    expect(result.items[0].saleItemId).toBe(items[0].id);
    expect(result.items[0].productName).toBe('Крем');
    expect(result.items[0].quantity).toBe(2);
    expect(Number(result.items[0].amount).toFixed(2)).toBe('300.00');

    const product = await prisma.product.findUniqueOrThrow({ where: { id: products[0].id } });
    expect(product.stock).toBe(7);
    expect(product.purchasePrice.toFixed(2)).toBe('80.00');

    const savedItem = await prisma.saleItem.findUniqueOrThrow({ where: { id: items[0].id } });
    expect(savedItem.returnedQuantity).toBe(2);

    const saved = await prisma.saleReturn.findUniqueOrThrow({
      where: { id: result.id },
      include: { items: true },
    });
    expect(saved.total.toFixed(2)).toBe('300.00');
    expect(saved.items[0].unitCost.toFixed(2)).toBe('80.00');

    const movements = await prisma.stockMovement.findMany({ where: { productId: products[0].id } });
    expect(movements).toHaveLength(1);
    expect(movements[0]).toMatchObject({ type: 'RETURN', quantity: 2, saleId: sale.id, returnId: result.id });
    expect(movements[0].unitCost?.toFixed(2)).toBe('80.00');
  });

  it('AC-5: three sequential returns refund 146.67, 146.66, 146.67 (total 440.00)', async () => {
    const { sale, items } = await createSale([
      { sku: 'SHAMPOO', name: 'Шампунь', price: '150.00', quantity: 3, discount: '10.00', stock: 0 },
    ]);
    const body = { items: [{ saleItemId: items[0].id, quantity: 1 }] };

    const first = await service.create(sale.id, body, null);
    const second = await service.create(sale.id, body, null);
    const third = await service.create(sale.id, body, null);

    expect(Number(first.total).toFixed(2)).toBe('146.67');
    expect(Number(second.total).toFixed(2)).toBe('146.66');
    expect(Number(third.total).toFixed(2)).toBe('146.67');
    expect(Number(first.items[0].amount).toFixed(2)).toBe('146.67');
    expect(Number(second.items[0].amount).toFixed(2)).toBe('146.66');
    expect(Number(third.items[0].amount).toFixed(2)).toBe('146.67');

    const aggregate = await prisma.saleReturn.aggregate({ _sum: { total: true } });
    expect(aggregate._sum.total?.toFixed(2)).toBe('440.00');
  });

  it('AC-8: a zero-sum line is returned for 0.00 and the goods go back to stock', async () => {
    const { sale, items, products } = await createSale([
      { sku: 'GIFT', name: 'Подарунок', price: '100.00', quantity: 1, discount: '100.00', stock: 0 },
    ]);

    const result = await service.create(sale.id, { items: [{ saleItemId: items[0].id, quantity: 1 }] }, null);

    expect(Number(result.total).toFixed(2)).toBe('0.00');
    expect(Number(result.items[0].amount).toFixed(2)).toBe('0.00');
    const product = await prisma.product.findUniqueOrThrow({ where: { id: products[0].id } });
    expect(product.stock).toBe(1);
    expect(await prisma.stockMovement.count({ where: { type: 'RETURN' } })).toBe(1);
  });

  it('AC-10: returning more than is left gives 409 with the remaining count and writes nothing', async () => {
    const { sale, items, products } = await createSale([
      { sku: 'SHAMPOO', name: 'Шампунь', price: '100.00', quantity: 3, stock: 0 },
    ]);
    await service.create(sale.id, { items: [{ saleItemId: items[0].id, quantity: 2 }] }, null);
    const before = await countWrites();

    await expectCoded(
      () => service.create(sale.id, { items: [{ saleItemId: items[0].id, quantity: 2 }] }, null),
      'RETURN_QUANTITY_TOO_HIGH',
      { available: 1, name: 'Шампунь' },
    );
    expect(await countWrites()).toEqual(before);
    const product = await prisma.product.findUniqueOrThrow({ where: { id: products[0].id } });
    expect(product.stock).toBe(2);
    const savedItem = await prisma.saleItem.findUniqueOrThrow({ where: { id: items[0].id } });
    expect(savedItem.returnedQuantity).toBe(2);
  });

  it('AC-10: returning an already fully returned line gives 409 and writes nothing', async () => {
    const { sale, items } = await createSale([
      { sku: 'SHAMPOO', name: 'Шампунь', price: '100.00', quantity: 3, stock: 0 },
    ]);
    await service.create(sale.id, { items: [{ saleItemId: items[0].id, quantity: 3 }] }, null);
    const before = await countWrites();

    await expectCoded(
      () => service.create(sale.id, { items: [{ saleItemId: items[0].id, quantity: 1 }] }, null),
      'RETURN_ALREADY_FULL',
      { name: 'Шампунь' },
    );
    expect(await countWrites()).toEqual(before);
  });

  it('AC-10: a failing second line rolls back the first line of the same request', async () => {
    const { sale, items, products } = await createSale([
      { sku: 'A', name: 'Товар А', price: '10.00', quantity: 2, stock: 0 },
      { sku: 'B', name: 'Товар Б', price: '20.00', quantity: 1, stock: 0 },
    ]);

    await expectCoded(
      () =>
        service.create(
          sale.id,
          {
            items: [
              { saleItemId: items[0].id, quantity: 1 },
              { saleItemId: items[1].id, quantity: 5 },
            ],
          },
          null,
        ),
      'RETURN_QUANTITY_TOO_HIGH',
      { available: 1, name: 'Товар Б' },
    );

    expect(await countWrites()).toEqual({ returns: 0, returnItems: 0, movements: 0 });
    const productA = await prisma.product.findUniqueOrThrow({ where: { id: products[0].id } });
    expect(productA.stock).toBe(0);
    const savedItem = await prisma.saleItem.findUniqueOrThrow({ where: { id: items[0].id } });
    expect(savedItem.returnedQuantity).toBe(0);
  });

  it('an item from another sale gives RETURN_ITEM_NOT_FROM_SALE (400) and writes nothing', async () => {
    const { sale } = await createSale([{ sku: 'A', name: 'Товар А', price: '10.00', quantity: 1, stock: 0 }]);
    const other = await createSale([{ sku: 'B', name: 'Товар Б', price: '20.00', quantity: 1, stock: 0 }]);

    await expectCoded(
      () => service.create(sale.id, { items: [{ saleItemId: other.items[0].id, quantity: 1 }] }, null),
      'RETURN_ITEM_NOT_FROM_SALE',
    );
    expect(await countWrites()).toEqual({ returns: 0, returnItems: 0, movements: 0 });
    const otherItem = await prisma.saleItem.findUniqueOrThrow({ where: { id: other.items[0].id } });
    expect(otherItem.returnedQuantity).toBe(0);
  });

  describe('AC-12 order: every line is checked against the sale before stock checks', () => {
    const cases = [
      { name: '[over-quantity line, foreign line]', foreignFirst: false },
      { name: '[foreign line, over-quantity line]', foreignFirst: true },
    ];

    it.each(cases)(
      '$name gives RETURN_ITEM_NOT_FROM_SALE (400), not 409, and writes nothing',
      async ({ foreignFirst }) => {
        const { sale, items, products } = await createSale([
          { sku: 'A', name: 'Товар А', price: '10.00', quantity: 2, stock: 4 },
        ]);
        const other = await createSale([{ sku: 'B', name: 'Товар Б', price: '20.00', quantity: 1, stock: 6 }]);
        const overQuantity = { saleItemId: items[0].id, quantity: 3 };
        const foreign = { saleItemId: other.items[0].id, quantity: 1 };
        const requestItems = foreignFirst ? [foreign, overQuantity] : [overQuantity, foreign];

        await expectCoded(() => service.create(sale.id, { items: requestItems }, null), 'RETURN_ITEM_NOT_FROM_SALE');
        expect(await countWrites()).toEqual({ returns: 0, returnItems: 0, movements: 0 });
        const product = await prisma.product.findUniqueOrThrow({ where: { id: products[0].id } });
        expect(product.stock).toBe(4);
        const otherProduct = await prisma.product.findUniqueOrThrow({ where: { id: other.products[0].id } });
        expect(otherProduct.stock).toBe(6);
        const savedItem = await prisma.saleItem.findUniqueOrThrow({ where: { id: items[0].id } });
        expect(savedItem.returnedQuantity).toBe(0);
        const otherItem = await prisma.saleItem.findUniqueOrThrow({ where: { id: other.items[0].id } });
        expect(otherItem.returnedQuantity).toBe(0);
      },
    );
  });

  it('stage 1: an empty request to a missing sale gets the request-shape error, not 404', async () => {
    await expectCoded(() => service.create(9999, { items: [] }, null), 'RETURN_NO_ITEMS');
  });

  it('AC-14: two parallel returns of the last unit let only one through', async () => {
    const { sale, items, products } = await createSale([
      { sku: 'SOAP', name: 'Мило', price: '50.00', quantity: 1, stock: 0 },
    ]);
    const body = { items: [{ saleItemId: items[0].id, quantity: 1 }] };

    const results = await Promise.allSettled([
      service.create(sale.id, body, null),
      service.create(sale.id, body, null),
    ]);

    const fulfilled = results.filter((result) => result.status === 'fulfilled');
    const rejected = results.filter((result) => result.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    const reason = (rejected[0] as PromiseRejectedResult).reason;
    await expectCoded(
      () => {
        throw reason;
      },
      'RETURN_ALREADY_FULL',
      { name: 'Мило' },
    );

    const product = await prisma.product.findUniqueOrThrow({ where: { id: products[0].id } });
    expect(product.stock).toBe(1);
    expect(await prisma.saleReturn.count()).toBe(1);
    expect(await prisma.stockMovement.count({ where: { type: 'RETURN' } })).toBe(1);
    const savedItem = await prisma.saleItem.findUniqueOrThrow({ where: { id: items[0].id } });
    expect(savedItem.returnedQuantity).toBe(1);
  });

  it.each<Source>(['IMPORT', 'HOROSHOP'])(
    'a %s sale gives RETURN_ONLY_TILL_SALES (400) and writes nothing',
    async (source) => {
      const { sale, items, products } = await createSale(
        [{ sku: 'A', name: 'Товар А', price: '10.00', quantity: 1, stock: 3 }],
        { source },
      );

      await expectCoded(
        () => service.create(sale.id, { items: [{ saleItemId: items[0].id, quantity: 1 }] }, null),
        'RETURN_ONLY_TILL_SALES',
      );
      expect(await countWrites()).toEqual({ returns: 0, returnItems: 0, movements: 0 });
      const product = await prisma.product.findUniqueOrThrow({ where: { id: products[0].id } });
      expect(product.stock).toBe(3);
    },
  );

  it('a missing sale gives SALE_NOT_FOUND (404) with the id', async () => {
    await expectCoded(() => service.create(4242, { items: [{ saleItemId: 1, quantity: 1 }] }, null), 'SALE_NOT_FOUND', {
      id: 4242,
    });
  });

  it.each<FiscalState>(['SKIPPED', 'FAILED'])(
    'AC-16: a sale with fiscal status %s can be returned',
    async (fiscalStatus) => {
      const { sale, items, products } = await createSale(
        [{ sku: 'A', name: 'Товар А', price: '10.00', quantity: 1, stock: 0 }],
        { fiscalStatus },
      );

      const result = await service.create(sale.id, { items: [{ saleItemId: items[0].id, quantity: 1 }] }, null);

      expect(Number(result.total).toFixed(2)).toBe('10.00');
      const product = await prisma.product.findUniqueOrThrow({ where: { id: products[0].id } });
      expect(product.stock).toBe(1);
    },
  );

  it('AC-17: an archived product gets its stock back and stays archived', async () => {
    const { sale, items, products } = await createSale([
      { sku: 'OLD', name: 'Архівний', price: '10.00', quantity: 2, stock: 0, isActive: false },
    ]);

    await service.create(sale.id, { items: [{ saleItemId: items[0].id, quantity: 2 }] }, null);

    const product = await prisma.product.findUniqueOrThrow({ where: { id: products[0].id } });
    expect(product.stock).toBe(2);
    expect(product.isActive).toBe(false);
  });

  it('AC-18: the comment is stored on the return and in the movement note', async () => {
    const { sale, items, products } = await createSale([
      { sku: 'A', name: 'Товар А', price: '10.00', quantity: 1, stock: 0 },
    ]);

    const result = await service.create(
      sale.id,
      {
        items: [{ saleItemId: items[0].id, quantity: 1 }],
        comment: 'Алергія',
      },
      null,
    );

    expect(result.comment).toBe('Алергія');
    const saved = await prisma.saleReturn.findUniqueOrThrow({ where: { id: result.id } });
    expect(saved.comment).toBe('Алергія');
    const movement = await prisma.stockMovement.findFirstOrThrow({ where: { productId: products[0].id } });
    expect(movement.note).toBe('Алергія');
  });

  it('AC-18: without a comment, comment and note are null', async () => {
    const { sale, items } = await createSale([{ sku: 'A', name: 'Товар А', price: '10.00', quantity: 1, stock: 0 }]);

    const result = await service.create(sale.id, { items: [{ saleItemId: items[0].id, quantity: 1 }] }, null);

    expect(result.comment).toBeNull();
    const movement = await prisma.stockMovement.findFirstOrThrow({ where: { returnId: result.id } });
    expect(movement.note).toBeNull();
  });

  it('a multi-line return writes one movement per line, all linked to the one return', async () => {
    const { sale, items } = await createSale([
      { sku: 'A', name: 'Товар А', price: '200.00', quantity: 1, stock: 0 },
      { sku: 'B', name: 'Товар Б', price: '100.00', quantity: 1, stock: 0 },
    ]);

    const result = await service.create(
      sale.id,
      {
        items: [
          { saleItemId: items[0].id, quantity: 1 },
          { saleItemId: items[1].id, quantity: 1 },
        ],
      },
      null,
    );

    expect(Number(result.total).toFixed(2)).toBe('300.00');
    expect(result.items).toHaveLength(2);
    const movements = await prisma.stockMovement.findMany({ where: { returnId: result.id } });
    expect(movements).toHaveLength(2);
  });

  it('AC-19/AC-20 (integration): a fiscal failure still leaves the return, stock and movement saved', async () => {
    fiscalizeReturn.mockRejectedValue(new Error('PRRO down'));
    const { sale, items, products } = await createSale([
      { sku: 'A', name: 'Товар А', price: '10.00', quantity: 1, stock: 0 },
    ]);

    const result = await service.create(sale.id, { items: [{ saleItemId: items[0].id, quantity: 1 }] }, null);

    expect(result.fiscalStatus).toBe('FAILED');
    const saved = await prisma.saleReturn.findUniqueOrThrow({ where: { id: result.id } });
    expect(saved.fiscalStatus).toBe('FAILED');
    const product = await prisma.product.findUniqueOrThrow({ where: { id: products[0].id } });
    expect(product.stock).toBe(1);
    expect(await prisma.stockMovement.count({ where: { type: 'RETURN' } })).toBe(1);
  });
});

describe('POST /api/sales/:id/returns (PostgreSQL, real app)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let baseUrl: string;
  let cookie: string;

  beforeAll(async () => {
    // The app reads these at start; CI has no .env.
    process.env.MCP_API_TOKEN = 'm'.repeat(40);
    process.env.OWNER_LOGIN = 'int-owner';
    process.env.OWNER_PASSWORD = 'int-owner-password';
    prisma = createTestPrisma();
    await prisma.$connect();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.listen(0);
    baseUrl = (await app.getUrl()).replace('[::1]', 'localhost');
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await truncateAllTables(prisma);
    const owner = await prisma.user.create({
      data: {
        login: 'owner',
        name: 'owner',
        nameKey: 'owner',
        passwordHash: 'scrypt$32768$8$1$salt$hash',
        role: 'OWNER',
      },
    });
    cookie = `${SESSION_COOKIE}=${await app.get(SessionsService).create(owner.id)}`;
  });

  it('AC-14: a return for sale 999 answers 404 with SALE_NOT_FOUND, params { id: 999 } and the English message', async () => {
    const response = await fetch(`${baseUrl}/api/sales/999/returns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'crm', Cookie: cookie },
      body: JSON.stringify({ items: [{ saleItemId: 1, quantity: 1 }] }),
    });

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      statusCode: 404,
      error: 'Not Found',
      code: 'SALE_NOT_FOUND',
      params: { id: 999 },
      message: 'Sale #999 not found',
    });
  });
});
