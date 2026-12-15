import type { RecognizedLine, RecognizeInvoiceResponse } from '@crm/shared';
import { describe, expect, it } from 'vitest';
import { makeProduct } from '../test/fixtures';
import type { PendingInvoiceLine, ReceiptDraft, ReceiptLine } from '../types/receipt';
import {
  applyRecognition,
  confirmPendingLine,
  hideDifference,
  invoiceDifference,
  mergeLines,
  removePendingLine,
} from './invoiceLines';

const soap = makeProduct({ id: 1, name: 'Мило', purchasePrice: '30.00', retailPrice: '50.00' });
const cream = makeProduct({ id: 2, name: 'Крем', purchasePrice: '0.00', retailPrice: '120.00' });

const recognized = (overrides: Partial<RecognizedLine> = {}): RecognizedLine => ({
  itemNo: '028004921',
  scent: 'Mahogany Teakwood',
  type: 'Hand Sanitizer',
  typeUk: 'Антисептик',
  quantity: 5,
  unitCost: '40.82',
  status: 'check',
  product: null,
  candidates: [],
  ...overrides,
});

const response = (
  lines: RecognizedLine[],
  overrides: Partial<RecognizeInvoiceResponse> = {},
): RecognizeInvoiceResponse => ({
  invoiceNumber: 'INV-1',
  rate: '41.25',
  delivery: '12.00',
  brand: 'Bath & Body Works',
  linesSubtotal: '100.00',
  expectedTotal: '204.10',
  warnings: [],
  lines,
  ...overrides,
});

const emptyDraft: ReceiptDraft = {
  supplierId: null,
  invoiceNumber: '',
  note: '',
  lines: [],
  pendingLines: [],
  recognition: null,
};

const line = (overrides: Partial<ReceiptLine> = {}): ReceiptLine => ({
  product: soap,
  quantity: 5,
  unitCost: 40.82,
  retailPrice: '',
  itemNos: ['A'],
  ...overrides,
});

const pending = (overrides: Partial<PendingInvoiceLine> = {}): PendingInvoiceLine => ({
  key: 'p1',
  ...recognized(),
  ...overrides,
});

const draftWith = (overrides: Partial<ReceiptDraft> = {}): ReceiptDraft => ({ ...emptyDraft, ...overrides });

describe('applyRecognition', () => {
  it('sets the supplier and fills the empty invoiceNumber', () => {
    const result = applyRecognition(emptyDraft, response([recognized()]), 7, 'en');

    expect(result.supplierId).toBe(7);
    expect(result.invoiceNumber).toBe('INV-1');
  });

  it('AC-24: fills an empty note with the English text built from rate and delivery', () => {
    const result = applyRecognition(emptyDraft, response([recognized()]), 7, 'en');

    expect(result.note).toBe('Recognised: rate 41.25, delivery $12.00');
  });

  it('AC-24: fills an empty note with the Ukrainian text in the Ukrainian UI', () => {
    const result = applyRecognition(emptyDraft, response([recognized()]), 7, 'uk');

    expect(result.note).toBe('Розпізнано: курс 41,25, доставка $12.00');
  });

  it('does not overwrite a filled invoiceNumber or note', () => {
    const result = applyRecognition(
      draftWith({ invoiceNumber: 'мій', note: 'моя' }),
      response([recognized()]),
      7,
      'uk',
    );

    expect(result.invoiceNumber).toBe('мій');
    expect(result.note).toBe('моя');
  });

  it('keeps invoiceNumber empty when the response has none', () => {
    const result = applyRecognition(emptyDraft, response([recognized()], { invoiceNumber: null }), 7, 'en');

    expect(result.invoiceNumber).toBe('');
  });

  it('AC-20: a memory line goes straight into lines marked fromMemory', () => {
    const memory = recognized({ status: 'memory', product: soap });

    const result = applyRecognition(emptyDraft, response([memory]), 7, 'en');

    expect(result.pendingLines).toEqual([]);
    expect(result.lines).toEqual([
      { product: soap, quantity: 5, unitCost: 40.82, retailPrice: '', itemNos: ['028004921'], fromMemory: true },
    ]);
  });

  it('AC-19: a memory line has an empty retail price', () => {
    const result = applyRecognition(emptyDraft, response([recognized({ status: 'memory', product: soap })]), 7, 'en');

    expect(result.lines[0].retailPrice).toBe('');
  });

  it('a memory line with null quantity and price gets empty strings', () => {
    const memory = recognized({ status: 'memory', product: soap, quantity: null, unitCost: null });

    const result = applyRecognition(emptyDraft, response([memory]), 7, 'en');

    expect(result.lines[0].quantity).toBe('');
    expect(result.lines[0].unitCost).toBe('');
  });

  it('AC-18: two memory lines of one product are merged', () => {
    const first = recognized({ status: 'memory', product: soap, itemNo: 'A', quantity: 5, unitCost: '40.82' });
    const second = recognized({ status: 'memory', product: soap, itemNo: 'B', quantity: 3, unitCost: '42.10' });

    const result = applyRecognition(emptyDraft, response([first, second]), 7, 'en');

    expect(result.lines).toHaveLength(1);
    expect(result.lines[0].quantity).toBe(8);
    expect(result.lines[0].unitCost).toBe(41.3);
    expect(result.lines[0].itemNos).toEqual(['A', 'B']);
  });

  it('check and notFound lines go to pendingLines with a unique key', () => {
    const check = recognized({ status: 'check', product: soap, itemNo: 'A' });
    const notFound = recognized({ status: 'notFound', itemNo: 'B' });

    const result = applyRecognition(emptyDraft, response([check, notFound]), 7, 'en');

    expect(result.lines).toEqual([]);
    expect(result.pendingLines).toHaveLength(2);
    expect(result.pendingLines[0]).toMatchObject({ itemNo: 'A', status: 'check' });
    expect(result.pendingLines[1]).toMatchObject({ itemNo: 'B', status: 'notFound' });
    expect(result.pendingLines[0].key).toBeTruthy();
    expect(result.pendingLines[0].key).not.toBe(result.pendingLines[1].key);
  });

  it('sets recognition with the expected total and a visible difference', () => {
    const result = applyRecognition(emptyDraft, response([recognized()], { expectedTotal: '204.10' }), 7, 'en');

    expect(result.recognition).toEqual({ expectedTotal: '204.10', differenceVisible: true });
  });

  it('does not change the draft it was given', () => {
    const before = structuredClone(emptyDraft);

    applyRecognition(emptyDraft, response([recognized({ status: 'memory', product: soap })]), 7, 'en');

    expect(emptyDraft).toEqual(before);
  });
});

describe('mergeLines (AC-18)', () => {
  it('averages the cost in whole kopecks: (5 x 40,82 + 3 x 42,10) / 8 = 41,30', () => {
    const merged = mergeLines(
      line({ quantity: 5, unitCost: 40.82 }),
      line({ quantity: 3, unitCost: 42.1, itemNos: ['B'] }),
    );

    expect(merged.quantity).toBe(8);
    expect(merged.unitCost).toBe(41.3);
  });

  it('rounds half up', () => {
    const merged = mergeLines(line({ quantity: 1, unitCost: 40.01 }), line({ quantity: 1, unitCost: 40.02 }));

    expect(merged.unitCost).toBe(40.02);
  });

  it('keeps both Item Nos, first line first', () => {
    const merged = mergeLines(line({ itemNos: ['A'] }), line({ itemNos: ['B'] }));

    expect(merged.itemNos).toEqual(['A', 'B']);
  });

  it('handles lines without itemNos', () => {
    const merged = mergeLines(line({ itemNos: undefined }), line({ itemNos: ['B'] }));

    expect(merged.itemNos).toEqual(['B']);
  });

  it('empty quantity in the first line gives an empty quantity and an empty price', () => {
    const merged = mergeLines(line({ quantity: '' }), line({ quantity: 3, unitCost: 42.1 }));

    expect(merged.quantity).toBe('');
    expect(merged.unitCost).toBe('');
  });

  it('empty quantity in the second line gives an empty quantity and an empty price', () => {
    const merged = mergeLines(line({ quantity: 5 }), line({ quantity: '', unitCost: 42.1 }));

    expect(merged.quantity).toBe('');
    expect(merged.unitCost).toBe('');
  });

  it('empty price in either line gives an empty price but keeps the quantity', () => {
    const first = mergeLines(line({ unitCost: '' }), line({ quantity: 3 }));
    const second = mergeLines(line({ quantity: 5 }), line({ quantity: 3, unitCost: '' }));

    expect(first.quantity).toBe(8);
    expect(first.unitCost).toBe('');
    expect(second.quantity).toBe(8);
    expect(second.unitCost).toBe('');
  });

  it('takes the retail price from the first line when it has one', () => {
    const merged = mergeLines(line({ retailPrice: 55 }), line({ retailPrice: 60 }));

    expect(merged.retailPrice).toBe(55);
  });

  it('takes the retail price from the second line when the first has none', () => {
    const merged = mergeLines(line({ retailPrice: '' }), line({ retailPrice: 60 }));

    expect(merged.retailPrice).toBe(60);
  });

  it('keeps the product of the first line', () => {
    expect(mergeLines(line(), line()).product).toBe(soap);
  });
});

describe('confirmPendingLine', () => {
  it('moves the pending line into lines with the chosen product', () => {
    const draft = draftWith({ pendingLines: [pending({ key: 'p1', itemNo: 'A', quantity: 5, unitCost: '40.82' })] });

    const result = confirmPendingLine(draft, 'p1', cream);

    expect(result.pendingLines).toEqual([]);
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0]).toMatchObject({
      product: cream,
      quantity: 5,
      unitCost: 40.82,
      retailPrice: '',
      itemNos: ['A'],
    });
    expect(result.lines[0].fromMemory).toBeFalsy();
  });

  it('puts empty strings for a null quantity and price', () => {
    const draft = draftWith({ pendingLines: [pending({ quantity: null, unitCost: null })] });

    const result = confirmPendingLine(draft, 'p1', cream);

    expect(result.lines[0].quantity).toBe('');
    expect(result.lines[0].unitCost).toBe('');
  });

  it('gives no itemNos for a line without Item No', () => {
    const draft = draftWith({ pendingLines: [pending({ itemNo: null })] });

    const result = confirmPendingLine(draft, 'p1', cream);

    expect(result.lines[0].itemNos ?? []).toEqual([]);
  });

  it('leaves the other pending lines alone', () => {
    const draft = draftWith({ pendingLines: [pending({ key: 'p1' }), pending({ key: 'p2', itemNo: 'Z' })] });

    const result = confirmPendingLine(draft, 'p1', cream);

    expect(result.pendingLines.map((item) => item.key)).toEqual(['p2']);
  });

  it('AC-18: merges into an existing line of the same product', () => {
    const draft = draftWith({
      lines: [line({ product: soap, quantity: 5, unitCost: 40.82, itemNos: ['A'] })],
      pendingLines: [pending({ itemNo: 'B', quantity: 3, unitCost: '42.10' })],
    });

    const result = confirmPendingLine(draft, 'p1', soap);

    expect(result.pendingLines).toEqual([]);
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0]).toMatchObject({ quantity: 8, unitCost: 41.3, itemNos: ['A', 'B'] });
  });

  it('merge empties the price when the pending line has no quantity', () => {
    const draft = draftWith({
      lines: [line({ product: soap })],
      pendingLines: [pending({ quantity: null })],
    });

    const result = confirmPendingLine(draft, 'p1', soap);

    expect(result.lines[0].quantity).toBe('');
    expect(result.lines[0].unitCost).toBe('');
  });

  it('merge keeps the retail price of the line that already had the product', () => {
    const draft = draftWith({ lines: [line({ product: soap, retailPrice: 55 })], pendingLines: [pending()] });

    const result = confirmPendingLine(draft, 'p1', soap);

    expect(result.lines[0].retailPrice).toBe(55);
  });

  it('confirming and merging do not hide the difference', () => {
    const recognition = { expectedTotal: '10.00', differenceVisible: true };
    const draft = draftWith({
      lines: [line({ product: soap })],
      pendingLines: [pending({ key: 'p1' }), pending({ key: 'p2' })],
      recognition,
    });

    const plain = confirmPendingLine(draft, 'p1', cream);
    const merged = confirmPendingLine(draft, 'p2', soap);

    expect(plain.recognition).toEqual(recognition);
    expect(merged.recognition).toEqual(recognition);
  });

  it('returns the draft unchanged for an unknown key', () => {
    const draft = draftWith({ pendingLines: [pending()] });

    expect(confirmPendingLine(draft, 'nope', cream)).toEqual(draft);
  });
});

describe('removePendingLine', () => {
  it('drops only the line with this key', () => {
    const draft = draftWith({ pendingLines: [pending({ key: 'p1' }), pending({ key: 'p2' })] });

    const result = removePendingLine(draft, 'p1');

    expect(result.pendingLines.map((item) => item.key)).toEqual(['p2']);
  });

  it('does not hide the difference', () => {
    const recognition = { expectedTotal: '10.00', differenceVisible: true };
    const draft = draftWith({ pendingLines: [pending()], recognition });

    expect(removePendingLine(draft, 'p1').recognition).toEqual(recognition);
  });
});

describe('invoiceDifference (AC-17)', () => {
  const visible = (expectedTotal: string) => ({ expectedTotal, differenceVisible: true });

  it('shows the receipt total minus the expected total, e.g. 0.12 UAH (en) and 0,12 грн (uk)', () => {
    const draft = draftWith({
      lines: [line({ quantity: 1, unitCost: 4496.65 })],
      recognition: visible('4496.53'),
    });

    expect(invoiceDifference(draft, 'en')).toBe('0.12 UAH');
  });

  it('puts a minus when the receipt total is smaller', () => {
    const draft = draftWith({
      lines: [line({ quantity: 1, unitCost: 4496.65 })],
      recognition: visible('4496.77'),
    });

    expect(invoiceDifference(draft, 'en')).toMatch(/^[-−‒–]0\.12 UAH$/);
  });

  it('counts pending lines too', () => {
    const draft = draftWith({
      lines: [line({ quantity: 2, unitCost: 10 })],
      pendingLines: [pending({ quantity: 3, unitCost: '5.00' })],
      recognition: visible('34.88'),
    });

    expect(invoiceDifference(draft, 'en')).toBe('0.12 UAH');
  });

  it('multiplies in whole kopecks, not floats', () => {
    // 3 x 0.10 is 0.30000000000000004 in floats
    const draft = draftWith({
      lines: [line({ quantity: 3, unitCost: 0.1 })],
      recognition: visible('0.29'),
    });

    expect(invoiceDifference(draft, 'en')).toBe('0.01 UAH');
  });

  it('is null when the difference is zero', () => {
    const draft = draftWith({ lines: [line({ quantity: 1, unitCost: 10 })], recognition: visible('10.00') });

    expect(invoiceDifference(draft, 'en')).toBeNull();
  });

  it('is null without recognition', () => {
    expect(invoiceDifference(draftWith({ lines: [line()], recognition: null }), 'en')).toBeNull();
  });

  it('is null when differenceVisible is false', () => {
    const draft = draftWith({
      lines: [line({ quantity: 1, unitCost: 4496.65 })],
      recognition: { expectedTotal: '4496.53', differenceVisible: false },
    });

    expect(invoiceDifference(draft, 'en')).toBeNull();
  });

  it('is null when a line in lines has no quantity', () => {
    const draft = draftWith({ lines: [line({ quantity: '' })], recognition: visible('1.00') });

    expect(invoiceDifference(draft, 'en')).toBeNull();
  });

  it('is null when a line in lines has no price', () => {
    const draft = draftWith({ lines: [line({ unitCost: '' })], recognition: visible('1.00') });

    expect(invoiceDifference(draft, 'en')).toBeNull();
  });

  it('is null when a pending line has no quantity or no price', () => {
    const noQuantity = draftWith({ pendingLines: [pending({ quantity: null })], recognition: visible('1.00') });
    const noPrice = draftWith({ pendingLines: [pending({ unitCost: null })], recognition: visible('1.00') });

    expect(invoiceDifference(noQuantity, 'en')).toBeNull();
    expect(invoiceDifference(noPrice, 'en')).toBeNull();
  });

  it('writes the difference in the Ukrainian money format', () => {
    const draft = draftWith({
      lines: [line({ quantity: 1, unitCost: 4496.65 })],
      recognition: visible('4496.53'),
    });

    expect(invoiceDifference(draft, 'uk')).toBe('0,12 грн');
  });

  it('puts a minus before the Ukrainian amount when the receipt total is smaller', () => {
    const draft = draftWith({
      lines: [line({ quantity: 1, unitCost: 4496.65 })],
      recognition: visible('4496.77'),
    });

    expect(invoiceDifference(draft, 'uk')).toMatch(/^[-−‒–]0,12 грн$/);
  });

  it('does not use the hryvnia sign in either language', () => {
    const draft = draftWith({ lines: [line({ quantity: 1, unitCost: 10.12 })], recognition: visible('10.00') });

    expect(invoiceDifference(draft, 'en')).not.toContain('₴');
    expect(invoiceDifference(draft, 'uk')).not.toContain('₴');
  });
});

describe('hideDifference (AC-17)', () => {
  it('sets differenceVisible to false and keeps the expected total', () => {
    const draft = draftWith({ recognition: { expectedTotal: '10.00', differenceVisible: true } });

    expect(hideDifference(draft).recognition).toEqual({ expectedTotal: '10.00', differenceVisible: false });
  });

  it('leaves a draft without recognition as it is', () => {
    expect(hideDifference(emptyDraft).recognition).toBeNull();
  });

  it('keeps the other fields', () => {
    const draft = draftWith({ lines: [line()], recognition: { expectedTotal: '1.00', differenceVisible: true } });

    expect(hideDifference(draft).lines).toEqual(draft.lines);
  });
});
