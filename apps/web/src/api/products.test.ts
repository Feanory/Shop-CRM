import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createProduct, getProductByBarcode, getProducts } from './products';
import { request } from './request';

vi.mock('./request', () => ({ request: vi.fn() }));

beforeEach(() => {
  vi.mocked(request).mockReset();
});

describe('products api', () => {
  it('getProducts encodes the search text', () => {
    getProducts('rose & oud');

    expect(request).toHaveBeenCalledWith('/products?q=rose%20%26%20oud');
  });

  it('getProducts without search asks for all products', () => {
    getProducts();

    expect(request).toHaveBeenCalledWith('/products?q=');
  });

  it('getProductByBarcode calls the barcode endpoint', () => {
    getProductByBarcode('4820000000001');

    expect(request).toHaveBeenCalledWith('/products/barcode/4820000000001');
  });

  it('createProduct posts the product as JSON', () => {
    const product = { sku: 'A1', name: 'Мило', barcode: null, brand: null, retailPrice: 50, scentNotes: [] };

    createProduct(product);

    expect(request).toHaveBeenCalledWith('/products', { method: 'POST', body: JSON.stringify(product) });
  });
});
