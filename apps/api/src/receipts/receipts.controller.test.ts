import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ReceiptsController } from './receipts.controller.js';
import type { ReceiptsService } from './receipts.service.js';

describe('ReceiptsController', () => {
  const service = {
    list: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    post: vi.fn(),
  };
  let controller: ReceiptsController;

  beforeEach(() => {
    vi.clearAllMocks();
    controller = new ReceiptsController(service as unknown as ReceiptsService);
  });

  it('passes every request to the service', () => {
    const draft = { supplierId: 1, items: [{ productId: 1, quantity: 2, unitCost: 10 }] };

    controller.list({ status: 'DRAFT', page: 2 });
    controller.get(4);
    controller.create(draft);
    controller.update(4, draft);
    controller.remove(4);
    controller.post(4);

    expect(service.list).toHaveBeenCalledWith({ status: 'DRAFT', page: 2 });
    expect(service.get).toHaveBeenCalledWith(4);
    expect(service.create).toHaveBeenCalledWith(draft);
    expect(service.update).toHaveBeenCalledWith(4, draft);
    expect(service.remove).toHaveBeenCalledWith(4);
    expect(service.post).toHaveBeenCalledWith(4);
  });
});
