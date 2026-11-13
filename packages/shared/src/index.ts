// Types shared between API, web and MCP server.
// Money values come over JSON as strings (Prisma Decimal) — convert with Number() only for display.

export type PaymentMethod = 'CASH' | 'CARD';
export type FiscalStatus = 'PENDING' | 'FISCALIZED' | 'FAILED' | 'SKIPPED';
export type MovementType = 'RECEIPT' | 'SALE' | 'WRITE_OFF' | 'ADJUSTMENT' | 'RETURN';

export interface Product {
  id: number;
  sku: string;
  barcode: string | null;
  name: string;
  brand: string | null;
  category: string | null;
  scentNotes: string[];
  purchasePrice: string;
  retailPrice: string;
  stock: number;
  minStock: number;
  horoshopId: string | null;
  isActive: boolean;
  createdAt: string;
}

/** One page of a list endpoint, e.g. GET /api/products. */
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export type ProductSortField =
  | 'name'
  | 'sku'
  | 'brand'
  | 'category'
  | 'retailPrice'
  | 'purchasePrice'
  | 'stock'
  | 'createdAt';
export type StockFilter = 'all' | 'in' | 'low' | 'out';
export type ProductStatus = 'active' | 'archived';
export type SortOrder = 'asc' | 'desc';

/** Query of GET /api/products. All fields optional. */
export interface ProductListQuery {
  q?: string;
  brand?: string;
  category?: string;
  stock?: StockFilter;
  status?: ProductStatus;
  sort?: ProductSortField;
  order?: SortOrder;
  page?: number;
  pageSize?: number;
}

export interface FilterOption {
  value: string;
  count: number;
}

/** GET /api/products/filter-options */
export interface ProductFilterOptions {
  brands: FilterOption[];
  categories: FilterOption[];
}

/** A stock ledger row. quantity is signed: + receipt/return, - sale/write-off. */
export interface StockMovement {
  id: number;
  productId: number;
  type: MovementType;
  quantity: number;
  unitCost: string | null;
  saleId: number | null;
  note: string | null;
  createdAt: string;
}

export interface CreateSaleItem {
  productId: number;
  quantity: number;
}

export interface CreateSaleRequest {
  items: CreateSaleItem[];
  paymentMethod: PaymentMethod;
  customerPhone?: string;
  discount?: number;
}

export interface Sale {
  id: number;
  total: string;
  discount: string;
  paymentMethod: PaymentMethod;
  fiscalStatus: FiscalStatus;
  fiscalId: string | null;
  createdAt: string;
}
