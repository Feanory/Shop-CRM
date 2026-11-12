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
