import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { CreateSupplierDto, ListSuppliersQueryDto, UpdateSupplierDto } from './suppliers.dto.js';

function invalidFields(dtoClass: new () => object, body: object): string[] {
  const errors = validateSync(plainToInstance(dtoClass, body));
  return errors.map((error) => error.property);
}

describe('CreateSupplierDto', () => {
  it('needs a non-empty name', () => {
    expect(invalidFields(CreateSupplierDto, {})).toEqual(['name']);
    expect(invalidFields(CreateSupplierDto, { name: '' })).toEqual(['name']);
  });

  it('accepts null for optional fields (the web form sends null for empty ones)', () => {
    expect(invalidFields(CreateSupplierDto, { name: 'Аромат ТОВ', phone: null, email: null, note: null })).toEqual([]);
  });
});

describe('UpdateSupplierDto', () => {
  it('allows any subset of fields and archiving', () => {
    expect(invalidFields(UpdateSupplierDto, { phone: '0501234567' })).toEqual([]);
    expect(invalidFields(UpdateSupplierDto, { isActive: false })).toEqual([]);
    expect(invalidFields(UpdateSupplierDto, { isActive: 'no' })).toEqual(['isActive']);
  });
});

describe('ListSuppliersQueryDto', () => {
  it('accepts known statuses only', () => {
    expect(invalidFields(ListSuppliersQueryDto, { status: 'archived' })).toEqual([]);
    expect(invalidFields(ListSuppliersQueryDto, { status: 'deleted' })).toEqual(['status']);
  });
});
