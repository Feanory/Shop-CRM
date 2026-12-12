import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { OrderList, OrderListItem } from '@crm/shared';
import { Prisma } from '../generated/prisma/client.js';
import type { OrderListService } from '../reports/order-list.service.js';
import type { ReportsService } from '../reports/reports.service.js';
import type { ProductsService } from '../products/products.service.js';
import { AI_TOOL_DEFINITIONS, AiToolsService } from './ai-tools.js';
import type { AiSalesService } from './ai-sales.service.js';
import { asReporter, createFakeReporter } from '../test/fake-reporter.js';

const NOW = new Date('2026-12-03T12:00:00.000Z');

const orderItem = (n: number, order = n): OrderListItem => ({
  productId: n,
  sku: `SKU-${n}`,
  name: `Товар ${n}`,
  brand: 'Kallos',
  stock: n,
  sold: n * 2,
  order,
  sum: '123.00',
});

const orderListOf = (items: OrderListItem[], days = 14, brand: string | null = null): OrderList => ({
  days,
  brand,
  items,
  total: '999.00',
});

describe('AI_TOOL_DEFINITIONS', () => {
  it('lists the seven tools in the Gemini function shape', () => {
    const names = AI_TOOL_DEFINITIONS.map((tool) => tool.name).sort();
    expect(names).toEqual(
      [
        'dead_stock',
        'order_list',
        'product_sales',
        'products',
        'sales_by_day',
        'sales_by_group',
        'sales_summary',
      ].sort(),
    );
    for (const tool of AI_TOOL_DEFINITIONS) {
      expect(tool.type).toBe('function');
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.parameters.type).toBe('object');
      expect(typeof tool.parameters.properties).toBe('object');
    }
  });

  it('requires from and to for the period tools', () => {
    for (const name of ['product_sales', 'sales_summary', 'sales_by_day', 'sales_by_group']) {
      const tool = AI_TOOL_DEFINITIONS.find((candidate) => candidate.name === name);
      expect(tool?.parameters.required).toEqual(expect.arrayContaining(['from', 'to']));
    }
  });
});

describe('AiToolsService', () => {
  const orderListService = { orderList: vi.fn() };
  const reports = { summary: vi.fn(), salesByDay: vi.fn(), salesByGroup: vi.fn() };
  const products = { list: vi.fn() };
  const aiSales = { productSales: vi.fn(), deadStock: vi.fn() };
  const reporter = createFakeReporter();
  let service: AiToolsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new AiToolsService(
      orderListService as unknown as OrderListService,
      reports as unknown as ReportsService,
      products as unknown as ProductsService,
      aiSales as unknown as AiSalesService,
      asReporter(reporter),
    );
  });

  describe('errors never throw', () => {
    it('unknown tool name gives ok: false', async () => {
      const outcome = await service.run('delete_everything', {}, NOW);
      expect(outcome.ok).toBe(false);
    });

    it('AC-17: order_list with days outside 1-90 gives an error and no list', async () => {
      for (const days of [0, 91]) {
        const outcome = await service.run('order_list', { days }, NOW);
        expect(outcome.ok).toBe(false);
        if (!outcome.ok) {
          expect(outcome.error.length).toBeGreaterThan(0);
        }
        expect('orderList' in outcome).toBe(false);
      }
      expect(orderListService.orderList).not.toHaveBeenCalled();
    });

    it('wrong arguments do not reach the data services', async () => {
      const outcome = await service.run('sales_summary', { from: 'вчора', to: '2026-12-02' }, NOW);
      expect(outcome.ok).toBe(false);
      expect(reports.summary).not.toHaveBeenCalled();
    });

    it('a failing data service gives ok: false instead of an exception', async () => {
      orderListService.orderList.mockRejectedValue(new Error('db down'));
      const outcome = await service.run('order_list', {}, NOW);
      expect(outcome.ok).toBe(false);
    });

    it('AC-6: a CRM failure is reported with the tool name only, never the arguments from the model', async () => {
      const failure = new Error('db down');
      orderListService.orderList.mockRejectedValue(failure);

      const outcome = await service.run('order_list', { days: 7, brand: 'СЕКРЕТНИЙ-БРЕНД' }, NOW);

      expect(outcome.ok).toBe(false);
      expect(reporter.report).toHaveBeenCalledTimes(1);
      expect(reporter.report).toHaveBeenCalledWith(failure, { tool: 'order_list' });
      expect(JSON.stringify(reporter.report.mock.calls)).not.toContain('СЕКРЕТНИЙ-БРЕНД');
    });

    it('AC-6: wrong arguments from the model are not a CRM failure and send no event', async () => {
      await service.run('sales_summary', { from: 'вчора', to: '2026-12-02' }, NOW);
      await service.run('delete_everything', {}, NOW);

      expect(reporter.report).not.toHaveBeenCalled();
    });
  });

  describe('order_list', () => {
    it('AC-17: asks for 7 days and the brand, and hands the full list to the screen', async () => {
      const list = orderListOf([orderItem(1, 3)], 7, 'Kallos');
      orderListService.orderList.mockResolvedValue(list);

      const outcome = await service.run('order_list', { days: 7, brand: 'Kallos' }, NOW);

      expect(orderListService.orderList).toHaveBeenCalledWith(7, 'Kallos', NOW);
      expect(outcome.ok).toBe(true);
      if (outcome.ok) {
        expect(outcome.orderList).toEqual(list);
      }
    });

    it('result rows have only name, sku, brand, stock, sold, order', async () => {
      orderListService.orderList.mockResolvedValue(orderListOf([orderItem(1, 3)]));

      const outcome = await service.run('order_list', {}, NOW);

      expect(outcome.ok && outcome.result).toEqual({
        total: 1,
        rows: [{ name: 'Товар 1', sku: 'SKU-1', brand: 'Kallos', stock: 1, sold: 2, order: 3 }],
      });
    });

    it('orders rows by the largest order first', async () => {
      orderListService.orderList.mockResolvedValue(orderListOf([orderItem(1, 2), orderItem(2, 9), orderItem(3, 5)]));

      const outcome = await service.run('order_list', {}, NOW);

      expect(outcome.ok && outcome.result.rows.map((row) => row.order)).toEqual([9, 5, 2]);
    });

    it('caps rows at 100 but keeps the real total, and the screen gets every item', async () => {
      const items = Array.from({ length: 150 }, (_, index) => orderItem(index + 1, index + 1));
      orderListService.orderList.mockResolvedValue(orderListOf(items));

      const outcome = await service.run('order_list', {}, NOW);

      expect(outcome.ok).toBe(true);
      if (outcome.ok) {
        expect(outcome.result.rows).toHaveLength(100);
        expect(outcome.result.total).toBe(150);
        expect(outcome.result.rows[0].order).toBe(150);
        expect(outcome.orderList?.items).toHaveLength(150);
      }
    });

    it('an empty list gives total 0 and no rows', async () => {
      orderListService.orderList.mockResolvedValue(orderListOf([]));

      const outcome = await service.run('order_list', {}, NOW);

      expect(outcome.ok && outcome.result).toEqual({ total: 0, rows: [] });
    });

    it('the sum and the list total are not in result', async () => {
      orderListService.orderList.mockResolvedValue(orderListOf([orderItem(1)]));

      const outcome = await service.run('order_list', {}, NOW);

      expect(JSON.stringify(outcome.ok && outcome.result)).not.toMatch(/sum|999\.00|123\.00|productId/);
    });
  });

  describe('products', () => {
    const product = {
      id: 5,
      sku: 'K-1',
      barcode: '123',
      name: 'Мус',
      brand: 'Kallos',
      category: 'Волосся',
      description: 'text',
      scentNotes: ['rose'],
      purchasePrice: new Prisma.Decimal('555.55'),
      retailPrice: new Prisma.Decimal('200.00'),
      stock: 4,
      minStock: 2,
      horoshopId: 'h1',
      isActive: true,
    };

    it('returns only the allowed fields, retailPrice as a money string', async () => {
      products.list.mockResolvedValue({ items: [product], total: 1, page: 1, pageSize: 100 });

      const outcome = await service.run('products', { query: 'мус', stock: 'low' }, NOW);

      expect(products.list).toHaveBeenCalledWith(expect.objectContaining({ q: 'мус', stock: 'low' }));
      expect(outcome.ok && outcome.result).toEqual({
        total: 1,
        rows: [
          {
            name: 'Мус',
            sku: 'K-1',
            brand: 'Kallos',
            category: 'Волосся',
            stock: 4,
            minStock: 2,
            retailPrice: '200.00',
          },
        ],
      });
    });

    it('asks for at most 100 products sorted by name, and reports the real total', async () => {
      products.list.mockResolvedValue({ items: [product], total: 340, page: 1, pageSize: 100 });

      const outcome = await service.run('products', {}, NOW);

      expect(products.list).toHaveBeenCalledWith(
        expect.objectContaining({ sort: 'name', order: 'asc', pageSize: 100 }),
      );
      expect(outcome.ok && outcome.result.total).toBe(340);
    });
  });

  describe('period tools use Kyiv day bounds (kyivDayRange)', () => {
    // 2026-12-02 in Kyiv (UTC+2): from 2026-12-01T22:00Z up to, not including, 2026-12-02T22:00Z.
    const dayStart = '2026-12-01T22:00:00.000Z';
    const dayEnd = new Date('2026-12-02T22:00:00.000Z').getTime();

    const expectDayBounds = (call: unknown[]) => {
      expect(new Date(call[0] as string).toISOString()).toBe(dayStart);
      const end = new Date(call[1] as string).getTime();
      expect(end).toBeLessThan(dayEnd);
      expect(end).toBeGreaterThanOrEqual(dayEnd - 1000);
    };

    it('sales_summary: one row with revenue, returns, receipts only', async () => {
      reports.summary.mockResolvedValue({
        from: dayStart,
        to: 'x',
        revenue: '500.00',
        returns: '0.00',
        receipts: 1,
        topProducts: [{ productId: 1, name: 'Мус', quantity: 2 }],
      });

      const outcome = await service.run('sales_summary', { from: '2026-12-02', to: '2026-12-02' }, NOW);

      expectDayBounds(reports.summary.mock.calls[0]);
      expect(outcome.ok && outcome.result).toEqual({
        total: 1,
        rows: [{ revenue: '500.00', returns: '0.00', receipts: 1 }],
      });
    });

    it('sales_by_day: day, receipts, discount, revenue; cost and profit are dropped', async () => {
      reports.salesByDay.mockResolvedValue([
        {
          day: '2026-12-02',
          receipts: 1,
          discount: new Prisma.Decimal('0'),
          revenue: new Prisma.Decimal('500'),
          cost: new Prisma.Decimal('300'),
          profit: new Prisma.Decimal('200'),
        },
      ]);

      const outcome = await service.run('sales_by_day', { from: '2026-12-02', to: '2026-12-02' }, NOW);

      expectDayBounds(reports.salesByDay.mock.calls[0]);
      expect(outcome.ok && outcome.result).toEqual({
        total: 1,
        rows: [{ day: '2026-12-02', receipts: 1, discount: '0.00', revenue: '500.00' }],
      });
    });

    it('sales_by_group: group, quantity, discount, revenue; cost and profit are dropped', async () => {
      reports.salesByGroup.mockResolvedValue([
        {
          group: 'Kallos',
          quantity: 3,
          discount: new Prisma.Decimal('10'),
          revenue: new Prisma.Decimal('590'),
          cost: new Prisma.Decimal('300'),
          profit: new Prisma.Decimal('290'),
        },
      ]);

      const outcome = await service.run(
        'sales_by_group',
        { from: '2026-12-02', to: '2026-12-02', groupBy: 'brand' },
        NOW,
      );

      expect(reports.salesByGroup.mock.calls[0][0]).toBe('brand');
      expectDayBounds(reports.salesByGroup.mock.calls[0].slice(1));
      expect(outcome.ok && outcome.result).toEqual({
        total: 1,
        rows: [{ group: 'Kallos', quantity: 3, discount: '10.00', revenue: '590.00' }],
      });
    });

    it('sales_by_day caps rows at 100 and keeps the real total', async () => {
      const rows = Array.from({ length: 120 }, (_, index) => ({
        day: `d${index}`,
        receipts: 1,
        discount: new Prisma.Decimal('0'),
        revenue: new Prisma.Decimal('1'),
        cost: new Prisma.Decimal('1'),
        profit: new Prisma.Decimal('0'),
      }));
      reports.salesByDay.mockResolvedValue(rows);

      const outcome = await service.run('sales_by_day', { from: '2026-01-01', to: '2026-12-02' }, NOW);

      expect(outcome.ok && outcome.result.rows).toHaveLength(100);
      expect(outcome.ok && outcome.result.total).toBe(120);
    });
  });

  describe('product_sales and dead_stock', () => {
    it('product_sales passes the arguments to AiSalesService and returns its result', async () => {
      const result = { total: 1, rows: [{ name: 'Мус', sku: 'K', brand: null, quantity: 2, revenue: '10.00' }] };
      aiSales.productSales.mockResolvedValue(result);

      const outcome = await service.run('product_sales', { from: '2026-12-01', to: '2026-12-02', query: 'мус' }, NOW);

      expect(aiSales.productSales).toHaveBeenCalledWith(
        expect.objectContaining({ from: '2026-12-01', to: '2026-12-02', query: 'мус' }),
      );
      expect(outcome).toEqual({ ok: true, result });
    });

    it('dead_stock defaults to 60 days and passes now', async () => {
      const result = { total: 0, rows: [] };
      aiSales.deadStock.mockResolvedValue(result);

      const outcome = await service.run('dead_stock', {}, NOW);

      expect(aiSales.deadStock).toHaveBeenCalledWith(expect.objectContaining({ days: 60 }), NOW);
      expect(outcome).toEqual({ ok: true, result });
    });

    it('rows from AiSalesService are capped at 100 with the total kept', async () => {
      const rows = Array.from({ length: 130 }, (_, index) => ({
        name: `n${index}`,
        sku: `s${index}`,
        brand: null,
        stock: 1,
        lastSaleAt: null,
      }));
      aiSales.deadStock.mockResolvedValue({ total: 130, rows });

      const outcome = await service.run('dead_stock', {}, NOW);

      expect(outcome.ok && outcome.result.rows).toHaveLength(100);
      expect(outcome.ok && outcome.result.total).toBe(130);
    });
  });
});
