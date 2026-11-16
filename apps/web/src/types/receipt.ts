import type { Product } from '@crm/shared';

/** One line of a receipt while it is being edited. NumberInput gives '' while a field is empty. */
export interface ReceiptLine {
  product: Product;
  quantity: number | string;
  /** Purchase price per unit in this delivery. */
  unitCost: number | string;
  /** New retail price; '' keeps the product's current price. */
  retailPrice: number | string;
}

/** A receipt in the editor. */
export interface ReceiptDraft {
  supplierId: number | null;
  invoiceNumber: string;
  note: string;
  lines: ReceiptLine[];
}
