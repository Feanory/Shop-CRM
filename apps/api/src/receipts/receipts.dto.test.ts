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
