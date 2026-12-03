import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getDeadStock,
  getDiscountedLines,
  getLowStock,
  getMovementsJournal,
  getOrderList,
  getSalesByDay,
  getSalesByGroup,
  getStockValue,
  getSummary,
} from './reports';
import { request } from './request';

vi.mock('./request', () => ({ request: vi.fn() }));

const period = { from: '2026-11-01T00:00:00.000Z', to: '2026-11-13T10:00:00.000Z' };
const periodQuery = 'from=2026-11-01T00%3A00%3A00.000Z&to=2026-11-13T10%3A00%3A00.000Z';

beforeEach(() => {
  vi.mocked(request).mockReset();
});

describe('reports api', () => {
  it('getSummary defaults to today or takes a period', () => {
    getSummary();
    getSummary(period);

    expect(request).toHaveBeenCalledWith('/reports/summary');
    expect(request).toHaveBeenCalledWith(`/reports/summary?${periodQuery}`);
  });

  it('getLowStock calls the low-stock endpoint', () => {
    getLowStock();

    expect(request).toHaveBeenCalledWith('/reports/low-stock');
  });

  it('sales reports send the period and grouping', () => {
    getSalesByDay(period);
    getSalesByGroup(period, 'category');

    expect(request).toHaveBeenCalledWith(`/reports/sales-by-day?${periodQuery}`);
    expect(request).toHaveBeenCalledWith(`/reports/sales-by-group?${periodQuery}&groupBy=category`);
  });

  it('discounted lines send the period', () => {
    getDiscountedLines(period);

    expect(request).toHaveBeenCalledWith(`/reports/discounts?${periodQuery}`);
  });

  it('stock reports call their endpoints', () => {
    getStockValue('brand');
    getDeadStock(60);

    expect(request).toHaveBeenCalledWith('/reports/stock-value?groupBy=brand');
    expect(request).toHaveBeenCalledWith('/reports/dead-stock?days=60');
  });

  it('movements journal adds the type only when chosen', () => {
    getMovementsJournal(period, 'WRITE_OFF');
    getMovementsJournal(period, null);

    expect(request).toHaveBeenCalledWith(`/reports/movements?${periodQuery}&type=WRITE_OFF`);
    expect(request).toHaveBeenCalledWith(`/reports/movements?${periodQuery}`);
  });

  it('getOrderList sends days and, when given, the brand', () => {
    getOrderList(7);
    getOrderList(14, 'Kallos');

    expect(request).toHaveBeenCalledWith('/reports/order-list?days=7');
    expect(request).toHaveBeenCalledWith('/reports/order-list?days=14&brand=Kallos');
  });

  it('getOrderList encodes the brand', () => {
    getOrderList(14, 'Black & White');

    expect(request).toHaveBeenCalledWith('/reports/order-list?days=14&brand=Black+%26+White');
  });
});
