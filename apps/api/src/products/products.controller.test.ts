import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProductsController } from './products.controller.js';
import type { ProductsService } from './products.service.js';

describe('ProductsController', () => {
  const service = {
    list: vi.fn(),
    findByBarcode: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    receive: vi.fn(),
  };
  let controller: ProductsController;

  beforeEach(() => {
    vi.clearAllMocks();
    controller = new ProductsController(service as unknown as ProductsService);
  });

  it('passes every request to the service', () => {
    const product = { sku: 'A1', name: 'Soap', retailPrice: 50 };
    const receipt = { items: [{ productId: 1, quantity: 2 }] };

    controller.list('soap');
    controller.byBarcode('482');
    controller.get(3);
    controller.create(product);
    controller.update(3, { name: 'Soap 2' });
    controller.receive(receipt);

    expect(service.list).toHaveBeenCalledWith('soap');
    expect(service.findByBarcode).toHaveBeenCalledWith('482');
    expect(service.get).toHaveBeenCalledWith(3);
    expect(service.create).toHaveBeenCalledWith(product);
    expect(service.update).toHaveBeenCalledWith(3, { name: 'Soap 2' });
    expect(service.receive).toHaveBeenCalledWith(receipt);
  });
});
