import type { Product, Receipt, ReceiptSummary, Sale, Supplier } from '@crm/shared';

/** A product with sensible defaults; pass only the fields a test cares about. */
export const makeProduct = (overrides: Partial<Product> = {}): Product => ({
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
  isActive: true,
  createdAt: '2026-11-12T10:00:00.000Z',
  ...overrides,
});

export const makeSale = (overrides: Partial<Sale> = {}): Sale => ({
  id: 1,
  total: '50.00',
  discount: '0.00',
  paymentMethod: 'CASH',
  fiscalStatus: 'SKIPPED',
  fiscalId: null,
  createdAt: '2026-11-12T10:00:00.000Z',
  ...overrides,
});

export const makeSupplier = (overrides: Partial<Supplier> = {}): Supplier => ({
  id: 1,
  name: 'Аромат ТОВ',
  phone: '0501234567',
  email: 'office@aromat.ua',
  note: null,
  isActive: true,
  createdAt: '2026-11-12T10:00:00.000Z',
  ...overrides,
});

/** A draft receipt with one line: 5 pcs of the default product at 30.00. */
export const makeReceipt = (overrides: Partial<Receipt> = {}): Receipt => ({
  id: 1,
  supplierId: 1,
  supplier: { name: 'Аромат ТОВ' },
  invoiceNumber: 'РН-42',
  status: 'DRAFT',
  total: '150.00',
  note: null,
  createdAt: '2026-11-12T10:00:00.000Z',
  postedAt: null,
  items: [{ id: 1, productId: 1, quantity: 5, unitCost: '30.00', retailPrice: null, product: makeProduct() }],
  ...overrides,
});

export const makeReceiptSummary = (overrides: Partial<ReceiptSummary> = {}): ReceiptSummary => ({
  id: 1,
  supplierId: 1,
  supplier: { name: 'Аромат ТОВ' },
  invoiceNumber: 'РН-42',
  status: 'DRAFT',
  total: '150.00',
  note: null,
  createdAt: '2026-11-12T10:00:00.000Z',
  postedAt: null,
  itemCount: 1,
  ...overrides,
});
