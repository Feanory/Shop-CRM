import type { ItemMatch, Product, Receipt, SaveReceiptRequest } from '@crm/shared';
import type { ReceiptDraft, ReceiptLine } from '../types/receipt';

export const emptyReceiptDraft: ReceiptDraft = {
  supplierId: null,
  invoiceNumber: '',
  note: '',
  lines: [],
  pendingLines: [],
  recognition: null,
};

/**
 * Adds one piece of the product: a new line at the current purchase price,
 * or +1 to the line that is already in the receipt.
 */
export const addLine = (lines: ReceiptLine[], product: Product): ReceiptLine[] => {
  const alreadyAdded = lines.some((line) => line.product.id === product.id);
  if (!alreadyAdded) {
    return [...lines, { product, quantity: 1, unitCost: Number(product.purchasePrice), retailPrice: '' }];
  }
  return lines.map((line) => {
    if (line.product.id !== product.id) {
      return line;
    }
    return { ...line, quantity: Number(line.quantity || 0) + 1 };
  });
};

export type ReceiptLineChanges = Partial<Pick<ReceiptLine, 'quantity' | 'unitCost' | 'retailPrice'>>;

export const updateLine = (lines: ReceiptLine[], productId: number, changes: ReceiptLineChanges): ReceiptLine[] =>
  lines.map((line) => (line.product.id === productId ? { ...line, ...changes } : line));

export const removeLine = (lines: ReceiptLine[], productId: number): ReceiptLine[] =>
  lines.filter((line) => line.product.id !== productId);

/** Cost × quantity, for display. The real total is calculated by the API. */
export const lineTotal = (line: ReceiptLine): number => Number(line.unitCost || 0) * Number(line.quantity || 0);

export const draftTotal = (lines: ReceiptLine[]): number => lines.reduce((sum, line) => sum + lineTotal(line), 0);

/** Retail price the product will have after posting: the new one, or the current one. */
export const retailPriceAfter = (line: ReceiptLine): number => {
  if (line.retailPrice === '') {
    return Number(line.product.retailPrice);
  }
  return Number(line.retailPrice);
};

/** Markup of the retail price over the delivery cost in whole percent; null when the cost is 0. */
export const markupPercent = (line: ReceiptLine): number | null => {
  const cost = Number(line.unitCost || 0);
  if (cost <= 0) {
    return null;
  }
  return Math.round(((retailPriceAfter(line) - cost) / cost) * 100);
};

/** Why the receipt cannot be saved yet, as text for the user; null when everything is fine. */
export const draftProblem = (draft: ReceiptDraft): string | null => {
  for (const line of draft.lines) {
    const quantity = Number(line.quantity);
    if (line.quantity === '' || !Number.isInteger(quantity) || quantity < 1) {
      return `Вкажіть кількість для «${line.product.name}»`;
    }
    if (line.unitCost === '' || Number(line.unitCost) < 0) {
      return `Вкажіть ціну закупівлі для «${line.product.name}»`;
    }
  }
  return null;
};

/** A saved receipt -> editor state. Money comes as strings from the API. */
export const receiptToDraft = (receipt: Receipt): ReceiptDraft => ({
  supplierId: receipt.supplierId,
  invoiceNumber: receipt.invoiceNumber ?? '',
  note: receipt.note ?? '',
  lines: receipt.items.map((item) => ({
    product: item.product,
    quantity: item.quantity,
    unitCost: Number(item.unitCost),
    retailPrice: item.retailPrice === null ? '' : Number(item.retailPrice),
  })),
  pendingLines: [],
  recognition: null,
});

/** Editor state -> API body. Empty optional fields become null. */
export const toSaveRequest = (draft: ReceiptDraft): SaveReceiptRequest => {
  const request: SaveReceiptRequest = {
    supplierId: draft.supplierId,
    invoiceNumber: draft.invoiceNumber.trim() || null,
    note: draft.note.trim() || null,
    items: draft.lines.map((line) => ({
      productId: line.product.id,
      quantity: Number(line.quantity),
      unitCost: Number(line.unitCost),
      retailPrice: line.retailPrice === '' ? null : Number(line.retailPrice),
    })),
  };
  const itemMatches: ItemMatch[] = [];
  for (const line of draft.lines) {
    for (const itemNo of line.itemNos ?? []) {
      itemMatches.push({ itemNo, productId: line.product.id });
    }
  }
  if (itemMatches.length > 0) {
    request.itemMatches = itemMatches;
  }
  return request;
};
