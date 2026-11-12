import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { CreateProductDto, CreateReceiptDto, UpdateProductDto } from './products.dto.js';

/** Returns the names of invalid fields, like the global ValidationPipe would see them. */
function invalidFields(dtoClass: new () => object, body: object): string[] {
  const errors = validateSync(plainToInstance(dtoClass, body));
  return errors.map((error) => error.property);
}

describe('CreateProductDto', () => {
  it('accepts a minimal product', () => {
    expect(invalidFields(CreateProductDto, { sku: 'A1', name: 'Soap', retailPrice: 50 })).toEqual([]);
  });

  it('requires sku, name and a non-negative price', () => {
    expect(invalidFields(CreateProductDto, { retailPrice: -1 })).toEqual(['sku', 'name', 'retailPrice']);
  });

  it('accepts null for optional fields (the web form sends null for empty ones)', () => {
    const body = { sku: 'A1', name: 'Soap', retailPrice: 50, barcode: null, brand: null };
    expect(invalidFields(CreateProductDto, body)).toEqual([]);
  });
});

describe('UpdateProductDto', () => {
  it('allows any subset of fields', () => {
    expect(invalidFields(UpdateProductDto, { name: 'New' })).toEqual([]);
  });
});

describe('CreateReceiptDto', () => {
  it('validates every item', () => {
    const body = { items: [{ productId: 1, quantity: 0 }] };
    expect(invalidFields(CreateReceiptDto, body)).toEqual(['items']);
  });

  it('accepts a valid receipt', () => {
    const body = { supplierId: 1, items: [{ productId: 1, quantity: 3, unitCost: 10.5 }] };
    expect(invalidFields(CreateReceiptDto, body)).toEqual([]);
  });
});
