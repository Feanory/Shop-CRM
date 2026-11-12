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
    const totals = calculateSaleTotals([{ productId: 1, quantity: 1 }], products, 9.9);

    expect(totals.total.toFixed(2)).toBe('190.00');
  });

  it('rejects a discount bigger than the subtotal', () => {
    expect(() => calculateSaleTotals([{ productId: 2, quantity: 1 }], products, 1)).toThrow(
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
