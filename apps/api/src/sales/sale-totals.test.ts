import { BadRequestException, NotFoundException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { calculateSaleTotals, type PricedProduct } from './sale-totals.js';

function product(id: number, price: string, stock = 10): PricedProduct {
  return { id, name: `Product ${id}`, stock, retailPrice: new Prisma.Decimal(price) };
}

const products = new Map([
  [1, product(1, '199.90')],
  [2, product(2, '0.10', 1)],
]);

describe('calculateSaleTotals', () => {
  it('sums lines with exact decimal math', () => {
    const totals = calculateSaleTotals(
      [
        { productId: 1, quantity: 3 },
        { productId: 2, quantity: 1 },
      ],
      products,
    );

    // 199.90 * 3 + 0.10 = 599.80 (floats would give 599.8000000000001)
    expect(totals.subtotal.toFixed(2)).toBe('599.80');
    expect(totals.discount.toFixed(2)).toBe('0.00');
    expect(totals.total.toFixed(2)).toBe('599.80');
  });

  it('subtracts the discount', () => {
    const totals = calculateSaleTotals([{ productId: 1, quantity: 1 }], products, { amount: 9.9 });

    expect(totals.total.toFixed(2)).toBe('190.00');
  });

  it('turns a percent into an amount rounded half up to kopecks', () => {
    // 10% of 199.90 = 19.99
    const tenPercent = calculateSaleTotals([{ productId: 1, quantity: 1 }], products, { percent: 10 });
    expect(tenPercent.discount.toFixed(2)).toBe('19.99');
    expect(tenPercent.total.toFixed(2)).toBe('179.91');

    // 15% of 199.90 = 29.985 -> 29.99
    const fifteenPercent = calculateSaleTotals([{ productId: 1, quantity: 1 }], products, { percent: 15 });
    expect(fifteenPercent.discount.toFixed(2)).toBe('29.99');
    expect(fifteenPercent.total.toFixed(2)).toBe('169.91');
  });

  it('allows a 100% discount', () => {
    const totals = calculateSaleTotals([{ productId: 1, quantity: 2 }], products, { percent: 100 });

    expect(totals.total.toFixed(2)).toBe('0.00');
  });

  it('rejects an amount and a percent together', () => {
    expect(() => calculateSaleTotals([{ productId: 1, quantity: 1 }], products, { amount: 5, percent: 5 })).toThrow(
      BadRequestException,
    );
  });

  it('rejects a discount bigger than the subtotal', () => {
    expect(() => calculateSaleTotals([{ productId: 2, quantity: 1 }], products, { amount: 1 })).toThrow(
      'Discount exceeds subtotal',
    );
  });

  it('rejects an unknown product', () => {
    expect(() => calculateSaleTotals([{ productId: 99, quantity: 1 }], products)).toThrow(NotFoundException);
  });

  it('rejects a quantity above stock', () => {
    expect(() => calculateSaleTotals([{ productId: 2, quantity: 2 }], products)).toThrow(BadRequestException);
  });
});
