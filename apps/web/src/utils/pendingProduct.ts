import type { NewProduct } from '../types/product';
import type { PendingInvoiceLine } from '../types/receipt';
import { emptyProductForm } from './productForm';
import type { ProductFormValues } from './productForm';

/** Prefill for the new-product form opened from a pending invoice line. */
export const pendingLineToFormValues = (line: PendingInvoiceLine, brand: string): ProductFormValues => {
  const nameParts = [line.typeUk, line.scent].filter((part) => part);
  return {
    ...emptyProductForm,
    name: nameParts.join(' '),
    brand,
    purchasePrice: line.unitCost === null ? '' : Number(line.unitCost),
  };
};

/** Product body for a pending line: carries the invoice line so the CRM remembers the match. */
export const toProductForPendingLine = (product: NewProduct, line: PendingInvoiceLine): NewProduct => {
  const body = { ...product };
  if (line.type && line.scent) {
    body.invoiceLine = { type: line.type, scent: line.scent };
  }
  return body;
};
