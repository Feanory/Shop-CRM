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
    filterOptions: vi.fn(),
    movements: vi.fn(),
    writeOff: vi.fn(),
    inventory: vi.fn(),
  };
  let controller: ProductsController;

  beforeEach(() => {
    vi.clearAllMocks();
    controller = new ProductsController(service as unknown as ProductsService);
  });

  it('passes every request to the service', () => {
    const product = { sku: 'A1', name: 'Soap', retailPrice: 50 };
    const receipt = { items: [{ productId: 1, quantity: 2 }] };

    controller.list({ q: 'soap', page: 2 });
    controller.byBarcode('482');
    controller.get(3);
    controller.create(product);
    controller.update(3, { name: 'Soap 2' });
    controller.receive(receipt);
    controller.filterOptions();
    controller.movements(3);
    controller.writeOff(3, { quantity: 1, reason: 'Брак' });
    controller.inventory(3, { actualStock: 5 });

    expect(service.list).toHaveBeenCalledWith({ q: 'soap', page: 2 });
    expect(service.filterOptions).toHaveBeenCalled();
    expect(service.movements).toHaveBeenCalledWith(3);
    expect(service.writeOff).toHaveBeenCalledWith(3, { quantity: 1, reason: 'Брак' });
    expect(service.inventory).toHaveBeenCalledWith(3, { actualStock: 5 });
    expect(service.findByBarcode).toHaveBeenCalledWith('482');
    expect(service.get).toHaveBeenCalledWith(3);
    expect(service.create).toHaveBeenCalledWith(product);
    expect(service.update).toHaveBeenCalledWith(3, { name: 'Soap 2' });
    expect(service.receive).toHaveBeenCalledWith(receipt);
  });
});
