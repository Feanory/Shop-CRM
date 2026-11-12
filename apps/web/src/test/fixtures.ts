import type { Product, Sale } from '@crm/shared';

/** A product with sensible defaults; pass only the fields a test cares about. */
export function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 1,
    sku: 'SKU-1',
    barcode: '4820000000001',
    name: 'Мило лавандове',
    brand: 'Lavanda',
    category: null,
    scentNotes: ['лаванда'],
    purchasePrice: '30.00',
    retailPrice: '50.00',
    stock: 10,
    minStock: 2,
    horoshopId: null,
    ...overrides,
  };
}

export function makeSale(overrides: Partial<Sale> = {}): Sale {
  return {
    id: 1,
    total: '50.00',
    discount: '0.00',
    paymentMethod: 'CASH',
    fiscalStatus: 'SKIPPED',
    fiscalId: null,
    createdAt: '2026-11-12T10:00:00.000Z',
    ...overrides,
  };
}
