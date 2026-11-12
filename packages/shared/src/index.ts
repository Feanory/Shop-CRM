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
