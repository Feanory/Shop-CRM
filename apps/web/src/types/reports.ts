import type { MovementType, SalesChannel } from '@crm/shared';

export interface TopProduct {
  productId: number;
  name?: string;
  quantity: number;
}

/** GET /api/reports/summary */
export interface Summary {
  from: string;
  to: string;
  /** Net revenue, after returns. */
  revenue: string;
  returns: string;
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
  /** All discounts given that day (line and receipt). */
  discount: string | null;
  /** Paid amount, after discounts. */
  revenue: string | null;
  /** Purchase price at the moment of sale. */
  /** Absent for sellers. */
  cost?: string | null;
  profit?: string | null;
}

/** One row of GET /api/reports/sales-by-group */
export interface GroupSales {
  group: string;
  quantity: number;
  /** Line discounts, including each line's share of receipt discounts. */
  discount: string | null;
  revenue: string | null;
  /** Absent for sellers. */
  cost?: string | null;
  profit?: string | null;
}

/** One row of GET /api/reports/sales-by-channel */
export interface ChannelSales {
  /** null = not specified. */
  channel: SalesChannel | null;
  receipts: number;
  /** Discounts and surcharge are as sold; returns do not change them. */
  discount: string | null;
  surcharge: string | null;
  returns: string | null;
  /** Paid amount after returns. */
  revenue: string | null;
  /** Absent for sellers. */
  cost?: string | null;
  profit?: string | null;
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
  saleId: number | null;
  type: MovementType;
  quantity: number;
  unitCost: string | null;
  note: string | null;
  createdAt: string;
  product: { id: number; sku: string; name: string; brand: string | null };
}

/** One row of GET /api/reports/discounts: a sale line sold with a discount. */
export interface DiscountedLine {
  id: number;
  quantity: number;
  /** Shelf price of one piece. */
  price: string;
  /** Whole discount on the line: its own plus its share of the receipt discount. */
  discount: string;
  sale: { id: number; createdAt: string };
  product: { id: number; sku: string; name: string; brand: string | null };
}
