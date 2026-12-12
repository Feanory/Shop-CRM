import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ReceiptsController } from './receipts.controller.js';
import type { ReceiptsService } from './receipts.service.js';
import type { InvoiceRecognitionService } from './invoice-recognition/invoice-recognition.service.js';

describe('ReceiptsController', () => {
  const service = {
    list: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    post: vi.fn(),
    assertActiveSupplier: vi.fn(),
  };
  const recognition = { recognize: vi.fn() };
  let controller: ReceiptsController;

  beforeEach(() => {
    vi.clearAllMocks();
    controller = new ReceiptsController(
      service as unknown as ReceiptsService,
      recognition as unknown as InvoiceRecognitionService,
    );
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

  describe('recognize', () => {
    const dto = { supplierId: 3, rate: '41,50', delivery: '0', files: [{ mimeType: 'image/png', data: 'AAAA' }] };

    it('checks the supplier first, then returns the recognition result', async () => {
      const order: string[] = [];
      service.assertActiveSupplier.mockImplementation(async () => {
        order.push('supplier');
      });
      const result = { lines: [] };
      recognition.recognize.mockImplementation(async () => {
        order.push('recognize');
        return result;
      });

      const answer = await controller.recognize(dto);

      expect(service.assertActiveSupplier).toHaveBeenCalledWith(3);
      expect(recognition.recognize).toHaveBeenCalledWith(dto);
      expect(order).toEqual(['supplier', 'recognize']);
      expect(answer).toBe(result);
    });

    it('does not recognize when the supplier check throws', async () => {
      const error = new Error('Виберіть постачальника');
      service.assertActiveSupplier.mockRejectedValue(error);

      await expect(controller.recognize(dto)).rejects.toBe(error);
      expect(recognition.recognize).not.toHaveBeenCalled();
    });
  });
});
