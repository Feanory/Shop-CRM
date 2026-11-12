/** Body of POST /api/products. The price is a number here; the API answers with a string. */
export interface NewProduct {
  sku: string;
  name: string;
  barcode: string | null;
  brand: string | null;
  retailPrice: number;
  scentNotes: string[];
}
