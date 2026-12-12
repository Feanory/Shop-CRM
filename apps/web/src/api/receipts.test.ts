import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createReceipt,
  deleteReceipt,
  getReceipt,
  getReceipts,
  postReceipt,
  recognizeInvoice,
  updateReceipt,
} from './receipts';
import { request } from './request';

vi.mock('./request', () => ({ request: vi.fn() }));

beforeEach(() => {
  vi.mocked(request).mockReset();
});

const draft = {
  supplierId: 1,
  invoiceNumber: 'РН-42',
  note: null,
  items: [{ productId: 1, quantity: 5, unitCost: 30, retailPrice: null }],
};

describe('receipts api', () => {
  it('getReceipts sends status and page as a query string', () => {
    getReceipts();
    getReceipts({ status: 'DRAFT', page: 2, pageSize: 50 });

    expect(request).toHaveBeenCalledWith('/receipts');
    expect(request).toHaveBeenCalledWith('/receipts?status=DRAFT&page=2&pageSize=50');
  });

  it('getReceipt loads one receipt', () => {
    getReceipt(7);

    expect(request).toHaveBeenCalledWith('/receipts/7');
  });

  it('createReceipt posts and updateReceipt puts the whole draft', () => {
    createReceipt(draft);
    updateReceipt(7, draft);

    expect(request).toHaveBeenCalledWith('/receipts', { method: 'POST', body: JSON.stringify(draft) });
    expect(request).toHaveBeenCalledWith('/receipts/7', { method: 'PUT', body: JSON.stringify(draft) });
  });

  it('deleteReceipt and postReceipt call their endpoints', () => {
    deleteReceipt(7);
    postReceipt(7);

    expect(request).toHaveBeenCalledWith('/receipts/7', { method: 'DELETE' });
    expect(request).toHaveBeenCalledWith('/receipts/7/post', { method: 'POST' });
  });

  it('createReceipt and updateReceipt send itemMatches when present', () => {
    const withMatches = { ...draft, itemMatches: [{ itemNo: 'A-1', productId: 1 }] };

    createReceipt(withMatches);
    updateReceipt(7, withMatches);

    expect(request).toHaveBeenCalledWith('/receipts', { method: 'POST', body: JSON.stringify(withMatches) });
    expect(request).toHaveBeenCalledWith('/receipts/7', { method: 'PUT', body: JSON.stringify(withMatches) });
  });

  it('AC-4: recognizeInvoice posts the invoice body to /receipts/recognize and passes the abort signal', () => {
    const body = {
      supplierId: 1,
      rate: '41,5',
      delivery: '100',
      files: [{ mimeType: 'image/jpeg', data: 'aGVsbG8=' }],
    };
    const controller = new AbortController();

    recognizeInvoice(body, controller.signal);

    expect(request).toHaveBeenCalledWith('/receipts/recognize', {
      method: 'POST',
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  });
});
