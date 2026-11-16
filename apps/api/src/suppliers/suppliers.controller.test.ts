import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SuppliersController } from './suppliers.controller.js';
import type { SuppliersService } from './suppliers.service.js';

describe('SuppliersController', () => {
  const service = { list: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn() };
  let controller: SuppliersController;

  beforeEach(() => {
    vi.clearAllMocks();
    controller = new SuppliersController(service as unknown as SuppliersService);
  });

  it('passes every request to the service', () => {
    controller.list({ status: 'all' });
    controller.get(2);
    controller.create({ name: 'Аромат ТОВ' });
    controller.update(2, { isActive: false });

    expect(service.list).toHaveBeenCalledWith('all');
    expect(service.get).toHaveBeenCalledWith(2);
    expect(service.create).toHaveBeenCalledWith({ name: 'Аромат ТОВ' });
    expect(service.update).toHaveBeenCalledWith(2, { isActive: false });
  });
});
