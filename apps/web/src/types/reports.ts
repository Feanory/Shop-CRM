import type { MovementType } from '@crm/shared';

export interface TopProduct {
  productId: number;
  name?: string;
  quantity: number;
}

/** GET /api/reports/summary */
export interface Summary {
  from: string;
  to: string;
  revenue: string | number;
  receipts: number;
  topProducts: TopProduct[];
}

/** One row of GET /api/reports/low-stock */
export interface LowStockItem {
  id: number;
  name: string;
  stock: number;
  minStock: number;
}

export type ReportGroup = 'brand' | 'category';

/** One row of GET /api/reports/sales-by-day. Sums are strings (Decimal) or null. */
export interface DailySales {
  day: string;
  receipts: number;
  /** Paid amount, after receipt discounts. */
  revenue: string | null;
  /** Purchase price at the moment of sale. */
  cost: string | null;
  profit: string | null;
}

/** One row of GET /api/reports/sales-by-group */
export interface GroupSales {
  group: string;
  quantity: number;
  revenue: string | null;
  cost: string | null;
  profit: string | null;
}

/** One row of GET /api/reports/stock-value */
export interface StockValueRow {
  group: string;
  products: number;
  units: number;
  costValue: string | null;
  retailValue: string | null;
}

/** One row of GET /api/reports/dead-stock */
export interface DeadStockRow {
  id: number;
  sku: string;
  name: string;
  brand: string | null;
  category: string | null;
  stock: number;
  costValue: string | null;
  lastSaleAt: string | null;
}

/** One row of GET /api/reports/movements: a movement with its product. */
export interface MovementWithProduct {
  id: number;
  productId: number;
  type: MovementType;
  quantity: number;
  unitCost: string | null;
  note: string | null;
  createdAt: string;
  product: { id: number; sku: string; name: string; brand: string | null };
}
