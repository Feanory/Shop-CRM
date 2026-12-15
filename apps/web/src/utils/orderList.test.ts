import type { OrderListItem } from '@crm/shared';
import { describe, expect, it, expectTypeOf } from 'vitest';
import { daysText, orderListText, orderListTitle } from './orderList';

const item = (overrides: Partial<OrderListItem>): OrderListItem => ({
  productId: 1,
  sku: 'KL-101',
  name: 'Мус для волосся',
  brand: 'Kallos',
  stock: 4,
  sold: 30,
  order: 10,
  sum: '1200.00',
  ...overrides,
});

describe('orderListText', () => {
  it('AC-13: writes "name (sku) — qty шт" without brand and prices', () => {
    expect(orderListText([item({})], 'uk')).toBe('Мус для волосся (KL-101) — 10 шт');
  });

  it('AC-13: puts one product per line, in the given order', () => {
    const text = orderListText(
      [item({}), item({ productId: 2, sku: 'AB-1', name: 'Шампунь', brand: null, order: 3, sum: null })],
      'uk',
    );

    expect(text).toBe('Мус для волосся (KL-101) — 10 шт\nШампунь (AB-1) — 3 шт');
  });

  it('returns an empty string for an empty list', () => {
    expect(orderListText([], 'uk')).toBe('');
  });
});

describe('orderListTitle', () => {
  it('AC-17: names the number of days', () => {
    expect(orderListTitle({ days: 7, brand: null }, 'uk')).toBe('Запас на 7 днів');
  });

  it.each([
    [1, 'Запас на 1 день'],
    [3, 'Запас на 3 дні'],
    [21, 'Запас на 21 день'],
    [90, 'Запас на 90 днів'],
  ])('uses the right word form for %i', (days, title) => {
    expect(orderListTitle({ days, brand: null }, 'uk')).toBe(title);
  });

  it('AC-19: adds the brand after a middle dot', () => {
    expect(orderListTitle({ days: 14, brand: 'Kallos' }, 'uk')).toBe('Запас на 14 днів · Kallos');
  });
});

describe('order list by language', () => {
  it.each([
    [1, '1 day'],
    [2, '2 days'],
    [5, '5 days'],
    [21, '21 days'],
  ])('AC-11: English daysText for %i', (days, text) => {
    expect(daysText(days, 'en')).toBe(text);
  });

  it.each([
    [1, '1 день'],
    [2, '2 дні'],
    [5, '5 днів'],
    [21, '21 день'],
  ])('AC-11: Ukrainian daysText for %i', (days, text) => {
    expect(daysText(days, 'uk')).toBe(text);
  });

  it('AC-11: English title', () => {
    expect(orderListTitle({ days: 2, brand: 'Brand' }, 'en')).toBe('Stock for 2 days · Brand');
    expect(orderListTitle({ days: 1, brand: null }, 'en')).toBe('Stock for 1 day');
  });

  it('AC-11: Ukrainian title', () => {
    expect(orderListTitle({ days: 2, brand: 'Brand' }, 'uk')).toBe('Запас на 2 дні · Brand');
    expect(orderListTitle({ days: 21, brand: null }, 'uk')).toBe('Запас на 21 день');
  });

  it('AC-11: English text says pcs', () => {
    const text = orderListText(
      [item({ name: 'Hair mousse', order: 10 }), item({ productId: 2, sku: 'AB-1', name: 'Shampoo', order: 3 })],
      'en',
    );
    expect(text).toBe('Hair mousse (KL-101) — 10 pcs\nShampoo (AB-1) — 3 pcs');
  });

  it('AC-11: Ukrainian text says шт', () => {
    expect(orderListText([item({ order: 10 })], 'uk')).toBe('Мус для волосся (KL-101) — 10 шт');
  });
});

describe('language', () => {
  it('is a required argument', () => {
    expectTypeOf<Parameters<typeof orderListText>['length']>().toEqualTypeOf<2>();
    expectTypeOf<Parameters<typeof daysText>['length']>().toEqualTypeOf<2>();
    expectTypeOf<Parameters<typeof orderListTitle>['length']>().toEqualTypeOf<2>();
  });
});
