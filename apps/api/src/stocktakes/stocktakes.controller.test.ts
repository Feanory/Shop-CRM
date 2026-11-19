import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StocktakesController } from './stocktakes.controller.js';
import type { StocktakesService } from './stocktakes.service.js';

describe('StocktakesController', () => {
  const service = {
    list: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    scan: vi.fn(),
    setCount: vi.fn(),
    removeItem: vi.fn(),
    remove: vi.fn(),
    post: vi.fn(),
  };
  let controller: StocktakesController;

  beforeEach(() => {
    vi.clearAllMocks();
    controller = new StocktakesController(service as unknown as StocktakesService);
  });

  it('passes every request to the service', () => {
    controller.list({ status: 'IN_PROGRESS' });
    controller.get(3);
    controller.create({ scope: 'BRAND', scopeValue: 'Lavanda' });
    controller.scan(3, { barcode: '482' });
    controller.setCount(3, 7, { counted: 4 });
    controller.removeItem(3, 7);
    controller.remove(3);
    controller.post(3, { uncounted: 'ZERO' });

    expect(service.list).toHaveBeenCalledWith({ status: 'IN_PROGRESS' });
    expect(service.get).toHaveBeenCalledWith(3);
    expect(service.create).toHaveBeenCalledWith({ scope: 'BRAND', scopeValue: 'Lavanda' });
    expect(service.scan).toHaveBeenCalledWith(3, '482');
    expect(service.setCount).toHaveBeenCalledWith(3, 7, 4);
    expect(service.removeItem).toHaveBeenCalledWith(3, 7);
    expect(service.remove).toHaveBeenCalledWith(3);
    expect(service.post).toHaveBeenCalledWith(3, 'ZERO');
  });
});
