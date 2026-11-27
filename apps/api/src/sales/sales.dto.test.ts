import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { CreateSaleDto } from './sales.dto.js';

function invalidFields(body: object): string[] {
  return validateSync(plainToInstance(CreateSaleDto, body)).map((error) => error.property);
}

describe('CreateSaleDto', () => {
  it('accepts a valid sale', () => {
    const body = { items: [{ productId: 1, quantity: 2 }], paymentMethod: 'CASH', discount: 10 };
    expect(invalidFields(body)).toEqual([]);
  });

  it('requires at least one item', () => {
    expect(invalidFields({ items: [], paymentMethod: 'CASH' })).toEqual(['items']);
  });

  it('allows only CASH or CARD', () => {
    expect(invalidFields({ items: [{ productId: 1, quantity: 1 }], paymentMethod: 'BITCOIN' })).toEqual([
      'paymentMethod',
    ]);
  });

  it('rejects a negative discount and a zero quantity', () => {
    const body = { items: [{ productId: 1, quantity: 0 }], paymentMethod: 'CARD', discount: -5 };
    expect(invalidFields(body)).toEqual(['items', 'discount']);
  });

  it('accepts a percent discount from 0 to 100', () => {
    const body = { items: [{ productId: 1, quantity: 1 }], paymentMethod: 'CASH', discountPercent: 100 };
    expect(invalidFields(body)).toEqual([]);
  });

  it('validates line discounts', () => {
    const valid = { items: [{ productId: 1, quantity: 1, discountPercent: 15 }], paymentMethod: 'CASH' };
    const invalid = { items: [{ productId: 1, quantity: 1, discountPercent: 150 }], paymentMethod: 'CASH' };

    expect(invalidFields(valid)).toEqual([]);
    expect(invalidFields(invalid)).toEqual(['items']);
  });

  it('rejects a percent discount above 100', () => {
    const body = { items: [{ productId: 1, quantity: 1 }], paymentMethod: 'CASH', discountPercent: 101 };
    expect(invalidFields(body)).toEqual(['discountPercent']);
  });
});
