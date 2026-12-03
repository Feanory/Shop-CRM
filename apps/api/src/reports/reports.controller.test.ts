import { describe, expect, it, vi } from 'vitest';
import { ReportsController } from './reports.controller.js';
import type { OrderListService } from './order-list.service.js';
import type { ReportsService } from './reports.service.js';

describe('ReportsController', () => {
  it('passes every request to the service', () => {
    const service = {
      lowStock: vi.fn(),
      summary: vi.fn(),
      salesByDay: vi.fn(),
      salesByGroup: vi.fn(),
      discountedLines: vi.fn(),
      stockValue: vi.fn(),
      movements: vi.fn(),
      deadStock: vi.fn(),
    };
    const controller = new ReportsController(service as unknown as ReportsService, {} as OrderListService);
    const period = { from: '2026-11-01', to: '2026-11-30' };

    controller.lowStock();
    controller.summary(period);
    controller.salesByDay(period);
    controller.salesByGroup({ ...period, groupBy: 'category' });
    controller.discounts(period);
    controller.stockValue({ groupBy: 'brand' });
    controller.movements({ ...period, type: 'WRITE_OFF' });
    controller.deadStock({ days: 90 });

    expect(service.lowStock).toHaveBeenCalled();
    expect(service.summary).toHaveBeenCalledWith('2026-11-01', '2026-11-30');
    expect(service.salesByDay).toHaveBeenCalledWith('2026-11-01', '2026-11-30');
    expect(service.salesByGroup).toHaveBeenCalledWith('category', '2026-11-01', '2026-11-30');
    expect(service.discountedLines).toHaveBeenCalledWith('2026-11-01', '2026-11-30');
    expect(service.stockValue).toHaveBeenCalledWith('brand');
    expect(service.movements).toHaveBeenCalledWith('2026-11-01', '2026-11-30', 'WRITE_OFF');
    expect(service.deadStock).toHaveBeenCalledWith(90);
  });

  it('passes order-list days and brand to OrderListService', async () => {
    const orderList = { orderList: vi.fn().mockResolvedValue({ items: [] }) };
    const controller = new ReportsController({} as ReportsService, orderList as unknown as OrderListService);

    const result = await controller.orderList({ days: 7, brand: 'Kallos' });

    expect(orderList.orderList).toHaveBeenCalledWith(7, 'Kallos');
    expect(result).toEqual({ items: [] });
  });
});
