import { describe, expect, it } from 'vitest';
import { makeProduct, makeReceipt } from '../test/fixtures';
import type { ReceiptLine } from '../types/receipt';
import {
  addLine,
  draftProblem,
  draftTotal,
  emptyReceiptDraft,
  lineTotal,
  receiptToDraft,
  removeLine,
  toSaveRequest,
  updateLine,
} from './receiptDraft';

const soap = makeProduct({ id: 1, name: 'Мило', purchasePrice: '30.00', retailPrice: '50.00' });
const cream = makeProduct({ id: 2, name: 'Крем', purchasePrice: '0.00', retailPrice: '120.00' });
const cart = makeProduct({ id: 3, name: 'Гель' });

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
});

describe('draftProblem', () => {
  it('accepts a valid draft, also an empty one', () => {
    expect(draftProblem(emptyReceiptDraft, 'en')).toBeNull();
    expect(draftProblem({ ...emptyReceiptDraft, lines: [line()] }, 'uk')).toBeNull();
  });

  it('names the line with a bad quantity or cost, in English', () => {
    const withLine = (overrides: Partial<ReceiptLine>) => ({ ...emptyReceiptDraft, lines: [line(overrides)] });

    expect(draftProblem(withLine({ quantity: 0 }), 'en')).toBe('Enter the quantity for “Мило”');
    expect(draftProblem(withLine({ quantity: '' }), 'en')).toBe('Enter the quantity for “Мило”');
    expect(draftProblem(withLine({ unitCost: '' }), 'en')).toBe('Enter the purchase price for “Мило”');
  });

  it('names the line with a bad quantity or cost, in Ukrainian', () => {
    const withLine = (overrides: Partial<ReceiptLine>) => ({ ...emptyReceiptDraft, lines: [line(overrides)] });

    expect(draftProblem(withLine({ quantity: 0 }), 'uk')).toBe('Вкажіть кількість для «Мило»');
    expect(draftProblem(withLine({ quantity: '' }), 'uk')).toBe('Вкажіть кількість для «Мило»');
    expect(draftProblem(withLine({ unitCost: '' }), 'uk')).toBe('Вкажіть ціну закупівлі для «Мило»');
  });

  it('keeps product names literal, also names that look like i18n syntax', () => {
    const odd = makeProduct({ id: 9, name: 'Крем {{x}} $t(a) & <b>' });
    const draft = { ...emptyReceiptDraft, lines: [line({ product: odd, quantity: '' })] };

    expect(draftProblem(draft, 'en')).toBe('Enter the quantity for “Крем {{x}} $t(a) & <b>”');
    expect(draftProblem(draft, 'uk')).toBe('Вкажіть кількість для «Крем {{x}} $t(a) & <b>»');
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
      pendingLines: [],
      recognition: null,
    });
  });

  it('emptyReceiptDraft has no pending lines and no recognition', () => {
    expect(emptyReceiptDraft.pendingLines).toEqual([]);
    expect(emptyReceiptDraft.recognition).toBeNull();
  });

  it('toSaveRequest sends empty fields as null', () => {
    const draft = {
      supplierId: null,
      invoiceNumber: ' РН-7 ',
      note: '',
      lines: [line({ retailPrice: 55 }), line({ product: cream })],
      pendingLines: [],
      recognition: null,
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

  it('AC-28: toSaveRequest sends itemMatches for all Item Nos of all lines with a product', () => {
    const draft = {
      ...emptyReceiptDraft,
      lines: [
        line({ itemNos: ['A', 'B'] }),
        line({ product: cream, itemNos: ['C'] }),
        line({ product: cart, itemNos: [] }),
      ],
    };

    expect(toSaveRequest(draft).itemMatches).toEqual([
      { itemNo: 'A', productId: 1 },
      { itemNo: 'B', productId: 1 },
      { itemNo: 'C', productId: 2 },
    ]);
  });

  it('AC-28: toSaveRequest has no itemMatches field when no line has an Item No', () => {
    const draft = { ...emptyReceiptDraft, lines: [line(), line({ product: cream, itemNos: [] })] };

    expect(toSaveRequest(draft)).not.toHaveProperty('itemMatches');
  });
});
