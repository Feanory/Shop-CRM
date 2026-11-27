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

  it('applies line discounts before the receipt discount', () => {
    const totals = calculateSaleTotals(
      [
        { productId: 1, quantity: 1, discountPercent: 50 },
        { productId: 2, quantity: 1, discount: 0.1 },
      ],
      products,
      { percent: 10 },
    );

    // 199.90 -> 99.95 on line 1, 0.10 -> 0 on line 2, then 10% of 99.95 = 10.00 (rounded half up)
    expect(totals.subtotal.toFixed(2)).toBe('200.00');
    expect(totals.discount.toFixed(2)).toBe('110.05');
    expect(totals.total.toFixed(2)).toBe('89.95');
  });

  it('spreads the receipt discount over lines, so line discounts add up to the sale discount', () => {
    const totals = calculateSaleTotals(
      [
        { productId: 1, quantity: 1, discount: 99.9 },
        { productId: 3, quantity: 1 },
      ],
      new Map([...products, [3, product(3, '100.00')]]),
      { amount: 20 },
    );

    // After line discounts both lines are 100.00, so each gets 10.00 of the receipt discount
    expect(totals.lines.map((line) => line.discount.toFixed(2))).toEqual(['109.90', '10.00']);
    expect(totals.discount.toFixed(2)).toBe('119.90');
    expect(totals.total.toFixed(2)).toBe('180.00');
  });

  it('keeps the price and quantity of each line', () => {
    const totals = calculateSaleTotals([{ productId: 1, quantity: 3 }], products);

    expect(totals.lines).toEqual([
      { productId: 1, quantity: 3, price: new Prisma.Decimal('199.90'), discount: new Prisma.Decimal(0) },
    ]);
  });

  it('rejects a line discount bigger than the line sum', () => {
    expect(() => calculateSaleTotals([{ productId: 2, quantity: 1, discount: 0.2 }], products)).toThrow(
      'Discount exceeds the sum for "Product 2"',
    );
  });

  it('rejects a receipt discount bigger than what is left after line discounts', () => {
    expect(() =>
      calculateSaleTotals([{ productId: 1, quantity: 1, discountPercent: 100 }], products, { amount: 1 }),
    ).toThrow('Discount exceeds subtotal');
  });

  it('rejects an unknown product', () => {
    expect(() => calculateSaleTotals([{ productId: 99, quantity: 1 }], products)).toThrow(NotFoundException);
  });

  it('rejects a quantity above stock', () => {
    expect(() => calculateSaleTotals([{ productId: 2, quantity: 2 }], products)).toThrow(BadRequestException);
  });
});
