import { describe, expect, it, vi } from 'vitest';
import { request } from './request';
import { createSale } from './sales';

vi.mock('./request', () => ({ request: vi.fn() }));

describe('sales api', () => {
  it('createSale posts the sale as JSON', () => {
    const sale = { items: [{ productId: 1, quantity: 2 }], paymentMethod: 'CARD' as const };

    createSale(sale);

    expect(request).toHaveBeenCalledWith('/sales', { method: 'POST', body: JSON.stringify(sale) });
  });
});
