import type { Product, RecognizedLine } from '@crm/shared';

/** One line of a receipt while it is being edited. NumberInput gives '' while a field is empty. */
export interface ReceiptLine {
  product: Product;
  quantity: number | string;
  /** Purchase price per unit in this delivery. */
  unitCost: number | string;
  /** New retail price; '' keeps the product's current price. */
  retailPrice: number | string;
  /** Supplier Item Nos this line was matched by; saved as item matches. */
  itemNos?: string[];
  /** The product came from the supplier's saved matches. */
  fromMemory?: boolean;
}

/** A recognized invoice line that still waits for the user to pick a product. */
export type PendingInvoiceLine = RecognizedLine & { key: string };

/** A receipt in the editor. */
export interface ReceiptDraft {
  supplierId: number | null;
  invoiceNumber: string;
  note: string;
  lines: ReceiptLine[];
  pendingLines: PendingInvoiceLine[];
  /** Set after invoice recognition: the invoice total to compare the receipt with. */
  recognition: { expectedTotal: string; differenceVisible: boolean } | null;
}
