import type {
  Product,
  Receipt,
  ReceiptSummary,
  Sale,
  Stocktake,
  StocktakeItem,
  StocktakeSummary,
  Supplier,
} from '@crm/shared';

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
  email: 'office@example.ua',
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

/** A counted stocktake line of the default product: 10 counted, 10 expected. */
export const makeStocktakeItem = (overrides: Partial<StocktakeItem> = {}): StocktakeItem => {
  const productId = overrides.productId ?? overrides.product?.id ?? 1;
  return {
    id: productId,
    productId,
    counted: 10,
    countedAt: '2026-11-19T10:00:00.000Z',
    expected: 10,
    unitCost: null,
    product: makeProduct({ id: productId }),
    ...overrides,
  };
};

/** A stocktake in progress for one brand, with one counted line. */
export const makeStocktake = (overrides: Partial<Stocktake> = {}): Stocktake => ({
  id: 1,
  status: 'IN_PROGRESS',
  scope: 'BRAND',
  scopeValue: 'Lavanda',
  note: null,
  shortageCost: '0.00',
  surplusCost: '0.00',
  createdAt: '2026-11-19T09:00:00.000Z',
  postedAt: null,
  items: [makeStocktakeItem()],
  ...overrides,
});

export const makeStocktakeSummary = (overrides: Partial<StocktakeSummary> = {}): StocktakeSummary => ({
  id: 1,
  status: 'IN_PROGRESS',
  scope: 'BRAND',
  scopeValue: 'Lavanda',
  note: null,
  shortageCost: '0.00',
  surplusCost: '0.00',
  createdAt: '2026-11-19T09:00:00.000Z',
  postedAt: null,
  itemCount: 10,
  countedCount: 4,
  ...overrides,
});
