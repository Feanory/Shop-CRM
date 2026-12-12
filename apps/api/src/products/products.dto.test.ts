import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ValidationPipe } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import {
  CreateProductDto,
  CreateReceiptDto,
  InventoryDto,
  ListProductsQueryDto,
  UpdateProductDto,
  WriteOffDto,
} from './products.dto.js';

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

describe('UpdateProductDto isActive', () => {
  it('accepts archiving and rejects non-booleans', () => {
    expect(invalidFields(UpdateProductDto, { isActive: false })).toEqual([]);
    expect(invalidFields(UpdateProductDto, { isActive: 'no' })).toEqual(['isActive']);
  });
});

describe('ListProductsQueryDto', () => {
  it('turns query-string numbers into numbers', () => {
    const query = plainToInstance(ListProductsQueryDto, { page: '2', pageSize: '50' });

    expect(query.page).toBe(2);
    expect(query.pageSize).toBe(50);
    expect(validateSync(query)).toEqual([]);
  });

  it('rejects unknown sort fields, filters and too big pages', () => {
    const body = { sort: 'password', stock: 'some', status: 'deleted', order: 'up', pageSize: '1000', page: '0' };
    expect(invalidFields(ListProductsQueryDto, body)).toEqual(['stock', 'status', 'sort', 'order', 'page', 'pageSize']);
  });
});

describe('WriteOffDto', () => {
  it('needs a positive quantity and a reason', () => {
    expect(invalidFields(WriteOffDto, { quantity: 0 })).toEqual(['quantity', 'reason']);
    expect(invalidFields(WriteOffDto, { quantity: 2, reason: 'Брак' })).toEqual([]);
  });
});

describe('InventoryDto', () => {
  it('accepts zero but not negative stock', () => {
    expect(invalidFields(InventoryDto, { actualStock: 0 })).toEqual([]);
    expect(invalidFields(InventoryDto, { actualStock: -1 })).toEqual(['actualStock']);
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

describe('CreateProductDto invoiceLine', () => {
  const base = { sku: 'A1', name: 'Soap', retailPrice: 50 };
  const toDto = (invoiceLine: unknown) => plainToInstance(CreateProductDto, { ...base, invoiceLine });
  const invalid = (invoiceLine: unknown) => validateSync(toDto(invoiceLine)).map((error) => error.property);

  it('AC-26: accepts type and scent of 1-200 characters, and no invoiceLine at all', () => {
    expect(invalid({ type: 'PocketBac Hand Sanitizer', scent: 'Mahogany Teakwood' })).toEqual([]);
    expect(invalid({ type: 'a'.repeat(200), scent: 'b'.repeat(200) })).toEqual([]);
    expect(invalidFields(CreateProductDto, base)).toEqual([]);
  });

  it('AC-26: rejects empty or over-long type and scent, and a missing one', () => {
    expect(invalid({ type: '', scent: 'x' })).toEqual(['invoiceLine']);
    expect(invalid({ type: 'x', scent: '' })).toEqual(['invoiceLine']);
    expect(invalid({ type: 'a'.repeat(201), scent: 'x' })).toEqual(['invoiceLine']);
    expect(invalid({ type: 'x', scent: 'b'.repeat(201) })).toEqual(['invoiceLine']);
    expect(invalid({ type: 'x' })).toEqual(['invoiceLine']);
  });

  it('AC-26: UpdateProductDto does not accept invoiceLine: the whitelist drops it', async () => {
    const pipe = new ValidationPipe({ whitelist: true, transform: true });

    const result = await pipe.transform(
      { name: 'New', invoiceLine: { type: 'Hand Sanitizer', scent: 'Mahogany' } },
      { type: 'body', metatype: UpdateProductDto },
    );

    expect(result).not.toHaveProperty('invoiceLine');
    expect(result).toMatchObject({ name: 'New' });
  });

  it('AC-26: CreateProductDto keeps invoiceLine through the whitelist pipe', async () => {
    const pipe = new ValidationPipe({ whitelist: true, transform: true });

    const result = await pipe.transform(
      { ...base, invoiceLine: { type: 'Hand Sanitizer', scent: 'Mahogany' } },
      { type: 'body', metatype: CreateProductDto },
    );

    expect(result.invoiceLine).toMatchObject({ type: 'Hand Sanitizer', scent: 'Mahogany' });
  });
});
