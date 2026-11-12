import { describe, expect, it, vi } from 'vitest';
import { ReportsController } from './reports.controller.js';
import type { ReportsService } from './reports.service.js';

describe('ReportsController', () => {
  it('passes every request to the service', () => {
    const service = { lowStock: vi.fn(), summary: vi.fn() };
    const controller = new ReportsController(service as unknown as ReportsService);

    controller.lowStock();
    controller.summary('2026-11-01', '2026-11-30');

    expect(service.lowStock).toHaveBeenCalled();
    expect(service.summary).toHaveBeenCalledWith('2026-11-01', '2026-11-30');
  });
});
