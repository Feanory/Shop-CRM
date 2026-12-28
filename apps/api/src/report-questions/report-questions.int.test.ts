import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { createTestPrisma, truncateAllTables } from '../test/test-database.js';
import { asReporter, createFakeReporter } from '../test/fake-reporter.js';
import { OrderListService } from '../reports/order-list.service.js';
import { ReportsService } from '../reports/reports.service.js';
import { ProductsService } from '../products/products.service.js';
import type { ReceiptsService } from '../receipts/receipts.service.js';
import { AiSalesService } from './ai-sales.service.js';
import { AiToolsService } from './ai-tools.js';
import { createGeminiClient } from './gemini-client.js';
import { ReportQuestionsService } from './report-questions.service.js';

const NOW = new Date('2026-12-03T12:00:00.000Z');
const SALE_AT = new Date('2026-12-02T21:30:00.000Z');

const SECRETS = {
  purchasePrice: '777.77',
  unitCost: '666.66',
  customerName: 'Клієнтка Секретна',
  customerPhone: '+380991112233',
  customerNote: 'Нотатка про клієнтку',
  sellerName: 'Продавець Секретний',
  sellerLogin: 'secret.seller',
  supplierName: 'Постачальник Таємний',
  supplierNote: 'нотатка постачальника',
  movementNote: 'Примітка до руху Таємна',
  receiptNote: 'Примітка до приходу Таємна',
  returnComment: 'Коментар повернення Таємний',
  // stock 3, minStock 10, sold 1, 14 days -> order 7; 7 x 777.77
  orderSum: '5444.39',
};

const TOOL_CALLS = [
  { name: 'order_list', arguments: { days: 14 } },
  { name: 'products', arguments: {} },
  { name: 'product_sales', arguments: { from: '2026-12-01', to: '2026-12-03' } },
  { name: 'sales_summary', arguments: { from: '2026-12-01', to: '2026-12-03' } },
  { name: 'sales_by_day', arguments: { from: '2026-12-01', to: '2026-12-03' } },
  { name: 'sales_by_group', arguments: { from: '2026-12-01', to: '2026-12-03', groupBy: 'brand' } },
  { name: 'sales_by_group', arguments: { from: '2026-12-01', to: '2026-12-03', groupBy: 'category' } },
  { name: 'dead_stock', arguments: { days: 1 } },
];

const jsonResponse = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });

describe('ReportQuestionsService (PostgreSQL, fake Gemini fetch)', () => {
  let prisma: PrismaService;
  let counter = 0;

  const createProduct = (options: {
    name: string;
    brand?: string;
    category?: string;
    stock: number;
    minStock?: number;
  }) => {
    counter += 1;
    return prisma.product.create({
      data: {
        sku: `SKU-${counter}`,
        name: options.name,
        brand: options.brand ?? null,
        category: options.category ?? null,
        retailPrice: '200.00',
        purchasePrice: SECRETS.purchasePrice,
        stock: options.stock,
        minStock: options.minStock ?? 0,
      },
    });
  };

  const seedEverything = async () => {
    const customer = await prisma.customer.create({
      data: { phone: SECRETS.customerPhone, name: SECRETS.customerName, note: SECRETS.customerNote },
    });
    const seller = await prisma.user.create({
      data: {
        login: SECRETS.sellerLogin,
        name: SECRETS.sellerName,
        nameKey: SECRETS.sellerName.toLowerCase(),
        passwordHash: 'scrypt$x',
        role: 'SELLER',
      },
    });
    const supplier = await prisma.supplier.create({
      data: { name: SECRETS.supplierName, phone: '+380501234567', note: SECRETS.supplierNote },
    });
    const product = await createProduct({
      name: 'Мус Kallos',
      brand: 'Kallos',
      category: 'Волосся',
      stock: 3,
      minStock: 10,
    });
    const sale = await prisma.sale.create({
      data: {
        source: 'POS',
        subtotal: '400.00',
        discount: '0.00',
        total: '400.00',
        paymentMethod: 'CASH',
        createdAt: SALE_AT,
        customerId: customer.id,
        userId: seller.id,
        items: {
          create: [
            {
              productId: product.id,
              quantity: 2,
              price: '200.00',
              basePrice: '200.00',
              unitCost: SECRETS.unitCost,
              discount: '0.00',
            },
          ],
        },
      },
      include: { items: true },
    });
    await prisma.saleReturn.create({
      data: {
        saleId: sale.id,
        total: '200.00',
        paymentMethod: 'CASH',
        comment: SECRETS.returnComment,
        userId: seller.id,
        createdAt: SALE_AT,
        items: {
          create: [{ saleItemId: sale.items[0].id, quantity: 1, amount: '200.00', unitCost: SECRETS.unitCost }],
        },
      },
    });
    const receipt = await prisma.receipt.create({
      data: {
        supplierId: supplier.id,
        status: 'POSTED',
        total: SECRETS.purchasePrice,
        note: SECRETS.receiptNote,
        items: { create: [{ productId: product.id, quantity: 1, unitCost: SECRETS.purchasePrice }] },
      },
    });
    await prisma.stockMovement.create({
      data: {
        productId: product.id,
        type: 'RECEIPT',
        quantity: 1,
        unitCost: SECRETS.purchasePrice,
        supplierId: supplier.id,
        receiptId: receipt.id,
        note: SECRETS.movementNote,
      },
    });
    await createProduct({ name: 'Залежалий', stock: 4 });
  };

  /** A Gemini that asks for every tool in the first response and answers in the second. */
  const fakeGemini = (mode: 'tools' | 'single') => {
    const bodies: string[] = [];
    const fetchFn = vi.fn(async (_url: unknown, init?: RequestInit) => {
      bodies.push(String(init?.body));
      const isFirst = bodies.length === 1;
      if (mode === 'tools' && isFirst) {
        const calls = TOOL_CALLS.map((toolCall, index) => ({
          type: 'function_call',
          id: `c${index}`,
          name: toolCall.name,
          arguments: toolCall.arguments,
        }));
        return jsonResponse({ steps: [{ type: 'thought', signature: 'sig' }, ...calls] });
      }
      return jsonResponse({ steps: [{ type: 'model_output', content: [{ type: 'text', text: 'Готово' }] }] });
    });
    return { bodies, fetchFn };
  };

  const buildService = (fetchFn: typeof fetch) => {
    const tools = new AiToolsService(
      new OrderListService(prisma),
      new ReportsService(prisma),
      new ProductsService(prisma, {} as ReceiptsService),
      new AiSalesService(prisma),
      asReporter(createFakeReporter()),
    );
    const client = createGeminiClient({
      config: { apiKey: 'test-key', model: 'gemini-3.8-flash', keyStatus: 'ok' },
      fetch: fetchFn,
      logger: { error: () => undefined, warn: () => undefined },
    });
    return new ReportQuestionsService(tools, client);
  };

  const expectNoSecrets = (bodies: string[]) => {
    for (const body of bodies) {
      for (const secret of Object.values(SECRETS)) {
        expect(body).not.toContain(secret);
      }
      expect(body).not.toContain('666');
    }
  };

  const snapshotTables = async () => {
    const tables = await prisma.$queryRaw<{ tablename: string }[]>`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations' ORDER BY tablename
    `;
    const snapshot: Record<string, string> = {};
    for (const { tablename } of tables) {
      const rows = await prisma.$queryRawUnsafe(`SELECT * FROM "public"."${tablename}" ORDER BY 1`);
      snapshot[tablename] = JSON.stringify(rows, (_key, value) =>
        typeof value === 'bigint' ? value.toString() : value,
      );
    }
    return snapshot;
  };

  beforeAll(async () => {
    prisma = createTestPrisma();
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await truncateAllTables(prisma);
    counter = 0;
  });

  it('AC-28: free question with all seven tools called sends no costs, order sums, people, suppliers or notes', async () => {
    await seedEverything();
    const { bodies, fetchFn } = fakeGemini('tools');
    const service = buildService(fetchFn as unknown as typeof fetch);

    const response = await service.ask({ question: 'Що замовити і скільки продали?' }, NOW);

    expect(response.error).toBeNull();
    expect(response.answer).toBe('Готово');
    expect(bodies).toHaveLength(2);
    // The second request holds the tool results, so they really ran.
    expect(bodies[1]).toContain('Мус Kallos');
    expectNoSecrets(bodies);
  });

  it('AC-28: explainOrderList mode sends no costs, order sums, people, suppliers or notes', async () => {
    await seedEverything();
    const { bodies, fetchFn } = fakeGemini('single');
    const service = buildService(fetchFn as unknown as typeof fetch);

    const response = await service.ask({ question: 'Що замовити?', explainOrderList: true }, NOW);

    expect(response).toEqual({ answer: 'Готово', orderList: null, error: null });
    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toContain('Мус Kallos');
    expect(JSON.parse(bodies[0]).tools).toBeUndefined();
    expectNoSecrets(bodies);
  });

  it('AC-29: "спиши 5 мусів" changes no rows in any table', async () => {
    await seedEverything();
    const before = await snapshotTables();
    const { fetchFn } = fakeGemini('tools');
    const service = buildService(fetchFn as unknown as typeof fetch);

    await service.ask({ question: 'спиши 5 мусів' }, NOW);
    const afterFree = await snapshotTables();
    await service.ask({ question: 'Що замовити?', explainOrderList: true }, NOW);
    const afterExplain = await snapshotTables();

    expect(afterFree).toEqual(before);
    expect(afterExplain).toEqual(before);
  });

  it('AC-33: the order list the model asked for reaches the response, with the CRM sums', async () => {
    await seedEverything();
    const { fetchFn } = fakeGemini('tools');
    const service = buildService(fetchFn as unknown as typeof fetch);

    const response = await service.ask({ question: 'Що замовити?' }, NOW);

    expect(response.orderList?.days).toBe(14);
    expect(response.orderList?.items.map((item: { name: string }) => item.name)).toEqual(['Мус Kallos']);
    expect(response.orderList?.total).toBe(SECRETS.orderSum);
  });
});
