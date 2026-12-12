import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  countProduct,
  createProduct,
  getProduct,
  getProductByBarcode,
  getProductFilterOptions,
  getProductMovements,
  getProducts,
  receiveProduct,
  updateProduct,
  writeOffProduct,
} from './products';
import { request } from './request';

vi.mock('./request', () => ({ request: vi.fn() }));

beforeEach(() => {
  vi.mocked(request).mockReset();
});

describe('products api', () => {
  it('getProducts sends filters, sort and page as a query string', () => {
    getProducts({ q: 'rose & oud', brand: 'BBW', page: 2 });

    expect(request).toHaveBeenCalledWith('/products?q=rose+%26+oud&brand=BBW&page=2');
  });

  it('getProducts without a query asks for the first page', () => {
    getProducts();

    expect(request).toHaveBeenCalledWith('/products');
  });

  it('getProductFilterOptions and getProductMovements call their endpoints', () => {
    getProduct(7);
    getProductFilterOptions();
    getProductMovements(7);

    expect(request).toHaveBeenCalledWith('/products/7');

    expect(request).toHaveBeenCalledWith('/products/filter-options');
    expect(request).toHaveBeenCalledWith('/products/7/movements');
  });

  it('getProductByBarcode calls the barcode endpoint', () => {
    getProductByBarcode('4820000000001');

    expect(request).toHaveBeenCalledWith('/products/barcode/4820000000001');
  });

  it('createProduct posts and updateProduct patches JSON', () => {
    const product = {
      sku: 'A1',
      name: 'Мило',
      barcode: null,
      brand: null,
      category: null,
      purchasePrice: 0,
      retailPrice: 50,
      minStock: 0,
      scentNotes: [],
    };

    createProduct(product);
    updateProduct(3, { isActive: false });

    expect(request).toHaveBeenCalledWith('/products', { method: 'POST', body: JSON.stringify(product) });
    expect(request).toHaveBeenCalledWith('/products/3', { method: 'PATCH', body: '{"isActive":false}' });
  });

  it('createProduct sends invoiceLine when present', () => {
    const product = {
      sku: 'A1',
      name: 'Мило',
      barcode: null,
      brand: null,
      category: null,
      retailPrice: 50,
      minStock: 0,
      scentNotes: [],
      invoiceLine: { type: 'Body Mist', scent: 'Rose' },
    };

    createProduct(product);

    expect(request).toHaveBeenCalledWith('/products', { method: 'POST', body: JSON.stringify(product) });
  });

  it('stock operations post to their endpoints', () => {
    receiveProduct(3, 5, 40, 'накладна 12');
    writeOffProduct(3, 2, 'Брак');
    countProduct(3, 7);

    expect(request).toHaveBeenCalledWith('/products/receipts', {
      method: 'POST',
      body: JSON.stringify({ note: 'накладна 12', items: [{ productId: 3, quantity: 5, unitCost: 40 }] }),
    });
    expect(request).toHaveBeenCalledWith('/products/3/write-off', {
      method: 'POST',
      body: JSON.stringify({ quantity: 2, reason: 'Брак' }),
    });
    expect(request).toHaveBeenCalledWith('/products/3/inventory', {
      method: 'POST',
      body: JSON.stringify({ actualStock: 7 }),
    });
  });
});
