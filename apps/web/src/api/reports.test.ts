import { describe, expect, it, vi } from 'vitest';
import { getLowStock, getSummary } from './reports';
import { request } from './request';

vi.mock('./request', () => ({ request: vi.fn() }));

describe('reports api', () => {
  it('getSummary calls the summary endpoint', () => {
    getSummary();

    expect(request).toHaveBeenCalledWith('/reports/summary');
  });

  it('getLowStock calls the low-stock endpoint', () => {
    getLowStock();

    expect(request).toHaveBeenCalledWith('/reports/low-stock');
  });
});
