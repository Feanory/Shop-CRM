import { describe, expect, it, vi } from 'vitest';
import { request } from './request';
import { createSale, createSaleReturn, getSale, getSales } from './sales';

vi.mock('./request', () => ({ request: vi.fn() }));

describe('sales api', () => {
  it('createSale posts the sale as JSON', () => {
    const sale = { items: [{ productId: 1, quantity: 2 }], paymentMethod: 'CARD' as const };

    createSale(sale);

    expect(request).toHaveBeenCalledWith('/sales', { method: 'POST', body: JSON.stringify(sale) });
  });

  it('AC-1: getSales requests the list for the given day', () => {
    getSales('2026-11-30');

    expect(request).toHaveBeenCalledWith('/sales?date=2026-11-30');
  });

  it('AC-2: getSale requests one sale by id', () => {
    getSale(7);

    expect(request).toHaveBeenCalledWith('/sales/7');
  });

  it('AC-4: createSaleReturn posts the return request as JSON to the sale', () => {
    const body = { items: [{ saleItemId: 3, quantity: 1 }], comment: 'брак' };

    createSaleReturn(7, body);

    expect(request).toHaveBeenCalledWith('/sales/7/returns', { method: 'POST', body: JSON.stringify(body) });
  });
});
