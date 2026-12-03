import { describe, expect, it } from 'vitest';
import { calculateOrderQuantity } from './order-quantity.js';

const quantity = (sold: number, stock: number, minStock: number, days = 14) =>
  calculateOrderQuantity({ sold, stock, minStock, days });

describe('calculateOrderQuantity', () => {
  it('AC-3: sold 30, stock 4, min 0 -> order 10', () => {
    expect(quantity(30, 4, 0)).toBe(10);
  });

  it('AC-4: sold 30, stock 4, min 20 -> order 16', () => {
    expect(quantity(30, 4, 20)).toBe(16);
  });

  it('AC-5: sold 10, stock 0, min 0 -> order 5 (4.67 rounded up)', () => {
    expect(quantity(10, 0, 0)).toBe(5);
  });

  it('AC-6: sold 0, stock 1, min 3 -> order 2', () => {
    expect(quantity(0, 1, 3)).toBe(2);
  });

  it('AC-7: sold 30, stock -2, min 0 -> order 16', () => {
    expect(quantity(30, -2, 0)).toBe(16);
  });

  it('AC-8: sold 30, stock 14, min 0 -> nothing to order', () => {
    expect(quantity(30, 14, 0)).toBeLessThanOrEqual(0);
  });

  it('AC-17: 7 days instead of 14: sold 30, stock 4, min 0 -> order 3', () => {
    expect(quantity(30, 4, 0, 7)).toBe(3);
  });

  it('edge: stock exactly covers the need -> nothing to order', () => {
    expect(quantity(30, 7, 0, 7)).toBeLessThanOrEqual(0);
  });

  it('edge: stock equal to min stock with no sales -> nothing to order', () => {
    expect(quantity(0, 3, 3)).toBeLessThanOrEqual(0);
  });

  it('edge: rounding up happens on the need, before subtracting stock', () => {
    // 10 * 14 / 30 = 4.67 -> 5; 5 - 4 = 1
    expect(quantity(10, 4, 0)).toBe(1);
  });
});
