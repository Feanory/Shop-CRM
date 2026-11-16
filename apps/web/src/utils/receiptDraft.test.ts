import { describe, expect, it } from 'vitest';
import { makeProduct, makeReceipt } from '../test/fixtures';
import type { ReceiptLine } from '../types/receipt';
import {
  addLine,
  draftProblem,
  draftTotal,
  emptyReceiptDraft,
  lineTotal,
  markupPercent,
  receiptToDraft,
  removeLine,
  toSaveRequest,
  updateLine,
} from './receiptDraft';

const soap = makeProduct({ id: 1, name: 'Мило', purchasePrice: '30.00', retailPrice: '50.00' });
const cream = makeProduct({ id: 2, name: 'Крем', purchasePrice: '0.00', retailPrice: '120.00' });

const line = (overrides: Partial<ReceiptLine> = {}): ReceiptLine => ({
  product: soap,
  quantity: 2,
  unitCost: 30,
  retailPrice: '',
  ...overrides,
});

describe('receipt lines', () => {
  it('addLine starts a new line at the current purchase price', () => {
    expect(addLine([], soap)).toEqual([{ product: soap, quantity: 1, unitCost: 30, retailPrice: '' }]);
  });

  it('addLine adds one more to an existing line', () => {
    const lines = addLine(addLine([line()], cream), soap);

    expect(lines.map((item) => item.quantity)).toEqual([3, 1]);
  });

  it('updateLine and removeLine touch only their product', () => {
    const lines = [line(), line({ product: cream })];

    expect(updateLine(lines, 2, { unitCost: 80 }).map((item) => item.unitCost)).toEqual([30, 80]);
    expect(removeLine(lines, 1).map((item) => item.product.id)).toEqual([2]);
  });

  it('calculates line and receipt totals, treating empty fields as 0', () => {
    expect(lineTotal(line({ quantity: 3, unitCost: 10.5 }))).toBe(31.5);
    expect(lineTotal(line({ quantity: '' }))).toBe(0);
    expect(draftTotal([line(), line({ product: cream, quantity: 1, unitCost: 80 })])).toBe(140);
  });

  it('markupPercent uses the new retail price, or the current one', () => {
    expect(markupPercent(line())).toBe(67);
    expect(markupPercent(line({ retailPrice: 60 }))).toBe(100);
    expect(markupPercent(line({ unitCost: 0 }))).toBeNull();
  });
});

describe('draftProblem', () => {
  it('accepts a valid draft, also an empty one', () => {
    expect(draftProblem(emptyReceiptDraft)).toBeNull();
    expect(draftProblem({ ...emptyReceiptDraft, lines: [line()] })).toBeNull();
  });

  it('names the line with a bad quantity or cost', () => {
    const withLine = (overrides: Partial<ReceiptLine>) => ({ ...emptyReceiptDraft, lines: [line(overrides)] });

    expect(draftProblem(withLine({ quantity: 0 }))).toBe('Вкажіть кількість для «Мило»');
    expect(draftProblem(withLine({ quantity: '' }))).toBe('Вкажіть кількість для «Мило»');
    expect(draftProblem(withLine({ unitCost: '' }))).toBe('Вкажіть ціну закупівлі для «Мило»');
  });
});

describe('receipt <-> draft', () => {
  it('receiptToDraft turns API strings into numbers', () => {
    const receipt = makeReceipt({ note: null });

    expect(receiptToDraft(receipt)).toEqual({
      supplierId: 1,
      invoiceNumber: 'РН-42',
      note: '',
      lines: [{ product: receipt.items[0].product, quantity: 5, unitCost: 30, retailPrice: '' }],
    });
  });

  it('toSaveRequest sends empty fields as null', () => {
    const draft = {
      supplierId: null,
      invoiceNumber: ' РН-7 ',
      note: '',
      lines: [line({ retailPrice: 55 }), line({ product: cream })],
    };

    expect(toSaveRequest(draft)).toEqual({
      supplierId: null,
      invoiceNumber: 'РН-7',
      note: null,
      items: [
        { productId: 1, quantity: 2, unitCost: 30, retailPrice: 55 },
        { productId: 2, quantity: 2, unitCost: 30, retailPrice: null },
      ],
    });
  });
});
