/** Body of POST /api/products and PATCH /api/products/:id. Prices are numbers here; the API answers with strings. */
export interface NewProduct {
  sku: string;
  name: string;
  barcode: string | null;
  brand: string | null;
  category: string | null;
  /** Left out when the user may not see costs (seller). */
  purchasePrice?: number;
  retailPrice: number;
  minStock: number;
  scentNotes: string[];
  /** Invoice line this product was made from; the API remembers the type translation. */
  invoiceLine?: { type: string; scent: string };
}

/** Stock operations available in the product card. */
export type StockOperation = 'receipt' | 'writeOff' | 'inventory';

/** What the stock operation form submits. */
export interface StockOperationValues {
  /** Receipt / write-off: how many units. Inventory: the counted stock. */
  quantity: number;
  /** Receipt only: purchase price per unit. */
  unitCost?: number;
  /** Write-off reason or inventory note. */
  note: string;
}
