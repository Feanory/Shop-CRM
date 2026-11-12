import { describe, expect, it, vi } from 'vitest';
import { SalesController } from './sales.controller.js';
import type { SalesService } from './sales.service.js';

describe('SalesController', () => {
  it('passes every request to the service', () => {
    const service = { create: vi.fn(), list: vi.fn(), get: vi.fn() };
    const controller = new SalesController(service as unknown as SalesService);
    const dto = { items: [{ productId: 1, quantity: 1 }], paymentMethod: 'CARD' as const };

    controller.create(dto);
    controller.list('2026-11-01', '2026-11-30');
    controller.get(7);

    expect(service.create).toHaveBeenCalledWith(dto);
    expect(service.list).toHaveBeenCalledWith('2026-11-01', '2026-11-30');
    expect(service.get).toHaveBeenCalledWith(7);
  });
});
