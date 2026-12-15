import type { Language, Product, RecognizeInvoiceResponse, RecognizedLine } from '@crm/shared';
import type { PendingInvoiceLine, ReceiptDraft, ReceiptLine } from '../types/receipt';
import { formatMoney } from './money';
import { recognitionNote } from './recognitionNote';

/** "40.82" or 40.82 -> 4082. Rounded, so float noise like 40.819999 cannot leak in. */
const toKopecks = (value: number | string): number => Math.round(Number(value) * 100);

const fromKopecks = (kopecks: number): number => kopecks / 100;

const isEmpty = (value: number | string | null): boolean => value === '' || value === null;

let pendingCounter = 0;

const nextPendingKey = (): string => {
  pendingCounter += 1;
  return `pending-${pendingCounter}`;
};

/** Divides integers and rounds half up. */
const divideHalfUp = (total: number, count: number): number => Math.floor((2 * total + count) / (2 * count));

/**
 * Merges two lines of one product. The cost is the weighted average in whole kopecks.
 * No quantity in either line -> empty quantity and price; no price in either -> empty price.
 */
export const mergeLines = (first: ReceiptLine, second: ReceiptLine): ReceiptLine => {
  let quantity: number | string = '';
  let unitCost: number | string = '';
  const firstQuantity = Number(first.quantity);
  const secondQuantity = Number(second.quantity);
  const hasBothQuantities = !isEmpty(first.quantity) && !isEmpty(second.quantity);
  const hasBothPrices = !isEmpty(first.unitCost) && !isEmpty(second.unitCost);

  if (hasBothQuantities) {
    quantity = firstQuantity + secondQuantity;
    if (hasBothPrices && firstQuantity + secondQuantity > 0) {
      const total = firstQuantity * toKopecks(first.unitCost) + secondQuantity * toKopecks(second.unitCost);
      unitCost = fromKopecks(divideHalfUp(total, firstQuantity + secondQuantity));
    }
  }

  let retailPrice = first.retailPrice;
  if (retailPrice === '') {
    retailPrice = second.retailPrice;
  }

  return {
    ...first,
    quantity,
    unitCost,
    retailPrice,
    itemNos: [...(first.itemNos ?? []), ...(second.itemNos ?? [])],
  };
};

const addOrMerge = (lines: ReceiptLine[], line: ReceiptLine): ReceiptLine[] => {
  const index = lines.findIndex((existing) => existing.product.id === line.product.id);
  if (index === -1) {
    return [...lines, line];
  }
  return lines.map((existing, position) => (position === index ? mergeLines(existing, line) : existing));
};

const toReceiptLine = (recognized: RecognizedLine, product: Product, fromMemory: boolean): ReceiptLine => {
  const line: ReceiptLine = {
    product,
    quantity: recognized.quantity === null ? '' : recognized.quantity,
    unitCost: recognized.unitCost === null ? '' : Number(recognized.unitCost),
    retailPrice: '',
  };
  if (recognized.itemNo !== null) {
    line.itemNos = [recognized.itemNo];
  }
  if (fromMemory) {
    line.fromMemory = true;
  }
  return line;
};

/** Puts a recognition answer into the draft: remembered lines go to the receipt, the rest wait for a decision. */
export const applyRecognition = (
  draft: ReceiptDraft,
  response: RecognizeInvoiceResponse,
  supplierId: number,
  language: Language,
): ReceiptDraft => {
  let lines = draft.lines;
  const pendingLines: PendingInvoiceLine[] = [...draft.pendingLines];

  for (const recognized of response.lines) {
    if (recognized.status === 'memory' && recognized.product !== null) {
      lines = addOrMerge(lines, toReceiptLine(recognized, recognized.product, true));
    } else {
      pendingLines.push({ ...recognized, key: nextPendingKey() });
    }
  }

  return {
    ...draft,
    supplierId,
    invoiceNumber: draft.invoiceNumber === '' ? (response.invoiceNumber ?? '') : draft.invoiceNumber,
    note: draft.note === '' ? recognitionNote(response, language) : draft.note,
    lines,
    pendingLines,
    recognition: { expectedTotal: response.expectedTotal, differenceVisible: true },
  };
};

/** The user picked a product for a pending line: it becomes a receipt line (merged if the product is already there). */
export const confirmPendingLine = (draft: ReceiptDraft, key: string, product: Product): ReceiptDraft => {
  const pending = draft.pendingLines.find((item) => item.key === key);
  if (pending === undefined) {
    return draft;
  }
  return {
    ...draft,
    lines: addOrMerge(draft.lines, toReceiptLine(pending, product, false)),
    pendingLines: draft.pendingLines.filter((item) => item.key !== key),
  };
};

export const removePendingLine = (draft: ReceiptDraft, key: string): ReceiptDraft => ({
  ...draft,
  pendingLines: draft.pendingLines.filter((item) => item.key !== key),
});

/**
 * Receipt total minus the invoice total in whole kopecks, e.g. "0.12 UAH" or "-0.12 UAH" (en), "0,12 грн" (uk).
 * Null when it is hidden, some line has no quantity or price, or the difference is zero.
 */
export const invoiceDifference = (draft: ReceiptDraft, language: Language): string | null => {
  if (draft.recognition === null || !draft.recognition.differenceVisible) {
    return null;
  }
  let total = 0;
  for (const line of draft.lines) {
    if (isEmpty(line.quantity) || isEmpty(line.unitCost)) {
      return null;
    }
    total += Number(line.quantity) * toKopecks(line.unitCost);
  }
  for (const line of draft.pendingLines) {
    if (isEmpty(line.quantity) || isEmpty(line.unitCost)) {
      return null;
    }
    total += Number(line.quantity) * toKopecks(line.unitCost as string);
  }
  const difference = total - toKopecks(draft.recognition.expectedTotal);
  if (difference === 0) {
    return null;
  }
  const sign = difference < 0 ? '-' : '';
  return `${sign}${formatMoney(Math.abs(difference) / 100, language)}`;
};

export const hideDifference = (draft: ReceiptDraft): ReceiptDraft => {
  if (draft.recognition === null) {
    return draft;
  }
  return { ...draft, recognition: { ...draft.recognition, differenceVisible: false } };
};
