import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { ListReceiptsQueryDto, SaveReceiptDto } from './receipts.dto.js';

function invalidFields(dtoClass: new () => object, body: object): string[] {
  const errors = validateSync(plainToInstance(dtoClass, body));
  return errors.map((error) => error.property);
}

describe('SaveReceiptDto', () => {
  it('accepts a full draft', () => {
    const body = {
      supplierId: 1,
      invoiceNumber: 'РН-42',
      note: null,
      items: [{ productId: 1, quantity: 3, unitCost: 10.5, retailPrice: 25 }],
    };
    expect(invalidFields(SaveReceiptDto, body)).toEqual([]);
  });

  it('accepts an empty draft without a supplier', () => {
    expect(invalidFields(SaveReceiptDto, { supplierId: null, items: [] })).toEqual([]);
  });

  it('validates every line', () => {
    expect(invalidFields(SaveReceiptDto, { items: [{ productId: 1, quantity: 0, unitCost: 5 }] })).toEqual(['items']);
    expect(invalidFields(SaveReceiptDto, { items: [{ productId: 1, quantity: 1 }] })).toEqual(['items']);
    expect(invalidFields(SaveReceiptDto, { items: [{ productId: 1, quantity: 1, unitCost: 1.999 }] })).toEqual([
      'items',
    ]);
  });

  it('requires the items array', () => {
    expect(invalidFields(SaveReceiptDto, {})).toEqual(['items']);
  });
});

describe('SaveReceiptDto itemMatches', () => {
  const items = [{ productId: 1, quantity: 1, unitCost: 5 }];
  const withMatches = (itemMatches: unknown) => ({ items, itemMatches });

  it('AC-28: accepts item matches with an itemNo of 1-40 characters and an integer productId', () => {
    expect(invalidFields(SaveReceiptDto, withMatches([{ itemNo: '028004921', productId: 1 }]))).toEqual([]);
    expect(invalidFields(SaveReceiptDto, withMatches([{ itemNo: 'x', productId: 1 }]))).toEqual([]);
    expect(invalidFields(SaveReceiptDto, withMatches([{ itemNo: 'x'.repeat(40), productId: 1 }]))).toEqual([]);
  });

  it('accepts a body without itemMatches', () => {
    expect(invalidFields(SaveReceiptDto, { items })).toEqual([]);
  });

  it('rejects an empty or 41-character itemNo', () => {
    expect(invalidFields(SaveReceiptDto, withMatches([{ itemNo: '', productId: 1 }]))).toEqual(['itemMatches']);
    expect(invalidFields(SaveReceiptDto, withMatches([{ itemNo: 'x'.repeat(41), productId: 1 }]))).toEqual([
      'itemMatches',
    ]);
  });

  it('rejects a missing itemNo, a non-integer productId and a non-array value', () => {
    expect(invalidFields(SaveReceiptDto, withMatches([{ productId: 1 }]))).toEqual(['itemMatches']);
    expect(invalidFields(SaveReceiptDto, withMatches([{ itemNo: 'a', productId: 1.5 }]))).toEqual(['itemMatches']);
    expect(invalidFields(SaveReceiptDto, withMatches([{ itemNo: 'a', productId: '1' }]))).toEqual(['itemMatches']);
    expect(invalidFields(SaveReceiptDto, withMatches('nope'))).toEqual(['itemMatches']);
  });

  it('allows up to 1000 pairs and rejects 1001', () => {
    const pairs = (count: number) => Array.from({ length: count }, (_, i) => ({ itemNo: `n${i}`, productId: 1 }));
    expect(invalidFields(SaveReceiptDto, withMatches(pairs(1000)))).toEqual([]);
    expect(invalidFields(SaveReceiptDto, withMatches(pairs(1001)))).toEqual(['itemMatches']);
  });
});

describe('ListReceiptsQueryDto', () => {
  it('turns query-string numbers into numbers', () => {
    const query = plainToInstance(ListReceiptsQueryDto, { page: '2', pageSize: '20', status: 'DRAFT' });

    expect(query.page).toBe(2);
    expect(validateSync(query)).toEqual([]);
  });

  it('rejects unknown statuses and too big pages', () => {
    expect(invalidFields(ListReceiptsQueryDto, { status: 'DELETED', pageSize: '1000' })).toEqual([
      'status',
      'pageSize',
    ]);
  });
});
