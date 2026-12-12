import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';
import {
  CreateStocktakeDto,
  ListStocktakesQueryDto,
  PostStocktakeDto,
  ScanDto,
  SetCountDto,
} from './stocktakes.dto.js';

function invalidFields(dtoClass: new () => object, body: object): string[] {
  const errors = validateSync(plainToInstance(dtoClass, body));
  return errors.map((error) => error.property);
}

describe('CreateStocktakeDto', () => {
  it('accepts every scope', () => {
    expect(invalidFields(CreateStocktakeDto, { scope: 'ALL' })).toEqual([]);
    expect(invalidFields(CreateStocktakeDto, { scope: 'CUSTOM', note: 'Вітрина' })).toEqual([]);
    expect(invalidFields(CreateStocktakeDto, { scope: 'BRAND', scopeValue: 'Lavanda' })).toEqual([]);
  });

  it('needs a name for the brand and category scopes', () => {
    expect(invalidFields(CreateStocktakeDto, { scope: 'BRAND' })).toEqual(['scopeValue']);
    expect(invalidFields(CreateStocktakeDto, { scope: 'CATEGORY', scopeValue: '' })).toEqual(['scopeValue']);
  });

  it('rejects unknown scopes', () => {
    expect(invalidFields(CreateStocktakeDto, { scope: 'SHELF' })).toEqual(['scope']);
  });
});

describe('ScanDto', () => {
  it('needs a barcode', () => {
    expect(invalidFields(ScanDto, { barcode: '482' })).toEqual([]);
    expect(invalidFields(ScanDto, { barcode: '' })).toEqual(['barcode']);
  });
});

describe('SetCountDto', () => {
  it('accepts a whole number from zero, or null', () => {
    expect(invalidFields(SetCountDto, { counted: 0 })).toEqual([]);
    expect(invalidFields(SetCountDto, { counted: null })).toEqual([]);
    expect(invalidFields(SetCountDto, { counted: -1 })).toEqual(['counted']);
    expect(invalidFields(SetCountDto, { counted: 1.5 })).toEqual(['counted']);
  });
});

describe('PostStocktakeDto', () => {
  it('accepts only the known choices for uncounted lines', () => {
    expect(invalidFields(PostStocktakeDto, { uncounted: 'ZERO' })).toEqual([]);
    expect(invalidFields(PostStocktakeDto, { uncounted: 'DROP' })).toEqual(['uncounted']);
  });
});

describe('ListStocktakesQueryDto', () => {
  it('turns query-string numbers into numbers and checks the status', () => {
    const query = plainToInstance(ListStocktakesQueryDto, { page: '2', status: 'IN_PROGRESS' });

    expect(query.page).toBe(2);
    expect(validateSync(query)).toEqual([]);
    expect(invalidFields(ListStocktakesQueryDto, { status: 'DRAFT' })).toEqual(['status']);
  });
});
