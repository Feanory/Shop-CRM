import { describe, expect, it } from 'vitest';
import type { OrderListItem } from '@crm/shared';
import { orderSum, orderTotal, sortOrderItems } from './order-list-rows.js';

const item = (name: string, brand: string | null, sum: string | null = null): OrderListItem => ({
  productId: 1,
  sku: 'S',
  name,
  brand,
  stock: 0,
  sold: 0,
  order: 1,
  sum,
});

describe('sortOrderItems', () => {
  it('orders by brand, then name, with products without a brand last', () => {
    const sorted = sortOrderItems([
      item('Яблуко', null),
      item('Бета', 'Kallos'),
      item('Альфа', 'Kallos'),
      item('Гамма', 'Alterra'),
      item('Без бренду', null),
    ]);

    expect(sorted.map((row) => row.name)).toEqual(['Гамма', 'Альфа', 'Бета', 'Без бренду', 'Яблуко']);
  });

  it('does not mutate the input', () => {
    const input = [item('Б', null), item('А', null)];
    sortOrderItems(input);
    expect(input.map((row) => row.name)).toEqual(['Б', 'А']);
  });
});

describe('orderSum', () => {
  it('multiplies order by purchase price into a money string', () => {
    expect(orderSum(10, '120.00')).toBe('1200.00');
  });

  it('is null when the price is 0', () => {
    expect(orderSum(10, '0.00')).toBeNull();
  });
});

describe('orderTotal', () => {
  it('adds the known sums and skips null ones', () => {
    expect(orderTotal([item('A', null, '1200.00'), item('B', null, null), item('C', null, '0.50')])).toBe('1200.50');
  });

  it('is null when every sum is null', () => {
    expect(orderTotal([item('A', null, null), item('B', null, null)])).toBeNull();
  });

  it('is null for an empty list', () => {
    expect(orderTotal([])).toBeNull();
  });
});
