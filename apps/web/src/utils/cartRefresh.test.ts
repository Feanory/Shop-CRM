import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/request';
import { makeProduct } from '../test/fixtures';
import { isLineDiscountValid } from './cart';
import { applyRefresh, isNotFound } from './cartRefresh';

const stored5 = makeProduct({ id: 5, name: 'Serum', retailPrice: '100.00', stock: 4 });
const stored8 = makeProduct({ id: 8, name: 'Cream', retailPrice: '50.00', stock: 9 });
const stored9 = makeProduct({ id: 9, name: 'Soap', retailPrice: '30.00', stock: 2 });

const INSTAGRAM = { before: 0, after: 0 };

describe('applyRefresh', () => {
  it('AC-6: takes the new price and stock, keeps quantity and discount, and reports old and new price', () => {
    const cart = [{ product: stored5, quantity: 3, discount: { mode: 'percent' as const, value: 10 } }];
    const fresh = { ...stored5, retailPrice: '120.00', stock: 1 };

    const result = applyRefresh(cart, { 5: { kind: 'ok', product: fresh } }, INSTAGRAM);

    expect(result.cart).toEqual([{ product: fresh, quantity: 3, discount: { mode: 'percent', value: 10 } }]);
    expect(result.priceChanges).toEqual([{ name: 'Serum', oldPrice: 100, newPrice: 120 }]);
    expect(result.removed).toEqual([]);
    expect(result.failed).toEqual([]);
  });

  it('AC-6: lists every changed product and skips one whose price is the same', () => {
    const cart = [
      { product: stored5, quantity: 1 },
      { product: stored8, quantity: 1 },
      { product: stored9, quantity: 1 },
    ];

    const result = applyRefresh(
      cart,
      {
        5: { kind: 'ok', product: { ...stored5, retailPrice: '120.00' } },
        8: { kind: 'ok', product: { ...stored8, retailPrice: '55.00' } },
        9: { kind: 'ok', product: { ...stored9, stock: 7 } },
      },
      INSTAGRAM,
    );

    expect(result.priceChanges.map((change) => change.name)).toEqual(['Serum', 'Cream']);
    expect(result.cart[2].product.stock).toBe(7);
  });

  it('AC-6: a price that differs only in trailing zeros is not a change', () => {
    const cart = [{ product: stored5, quantity: 1 }];

    const result = applyRefresh(cart, { 5: { kind: 'ok', product: { ...stored5, retailPrice: '100.0' } } }, INSTAGRAM);

    expect(result.priceChanges).toEqual([]);
  });

  it('AC-8: removes a missing line, keeps the others and names it by its stored name', () => {
    const cart = [
      { product: stored5, quantity: 1 },
      { product: stored8, quantity: 2 },
    ];

    const result = applyRefresh(cart, { 5: { kind: 'ok', product: stored5 }, 8: { kind: 'missing' } }, INSTAGRAM);

    expect(result.cart).toEqual([{ product: stored5, quantity: 1 }]);
    expect(result.removed).toEqual(['Cream']);
  });

  it('AC-9: an empty cart comes back when every product is gone, all named', () => {
    const cart = [
      { product: stored5, quantity: 1 },
      { product: stored8, quantity: 1 },
    ];

    const result = applyRefresh(cart, { 5: { kind: 'missing' }, 8: { kind: 'missing' } }, INSTAGRAM);

    expect(result.cart).toEqual([]);
    expect(result.removed).toEqual(['Serum', 'Cream']);
  });

  it('AC-17: keeps an amount discount that became invalid after a price drop', () => {
    const discount = { mode: 'amount' as const, value: 50 };
    const cart = [{ product: stored5, quantity: 1, discount }];

    const result = applyRefresh(cart, { 5: { kind: 'ok', product: { ...stored5, retailPrice: '40.00' } } }, INSTAGRAM);

    expect(result.cart[0].discount).toEqual(discount);
    expect(isLineDiscountValid(result.cart[0], 0)).toBe(false);
  });

  it('AC-20: a failed product keeps its stored data and is listed by name', () => {
    const cart = [
      { product: stored5, quantity: 2 },
      { product: stored8, quantity: 1 },
    ];

    const result = applyRefresh(cart, { 5: { kind: 'failed' }, 8: { kind: 'failed' } }, INSTAGRAM);

    expect(result.cart).toEqual(cart);
    expect(result.failed).toEqual(['Serum', 'Cream']);
    expect(result.priceChanges).toEqual([]);
    expect(result.removed).toEqual([]);
  });

  it('AC-21: updates 5, removes 8 and keeps 9 in one pass, each in its own list', () => {
    const cart = [
      { product: stored5, quantity: 1 },
      { product: stored8, quantity: 1 },
      { product: stored9, quantity: 1 },
    ];
    const fresh5 = { ...stored5, retailPrice: '120.00' };

    const result = applyRefresh(
      cart,
      {
        5: { kind: 'ok', product: fresh5 },
        8: { kind: 'missing' },
        9: { kind: 'failed' },
      },
      INSTAGRAM,
    );

    expect(result.cart).toEqual([
      { product: fresh5, quantity: 1 },
      { product: stored9, quantity: 1 },
    ]);
    expect(result.priceChanges).toEqual([{ name: 'Serum', oldPrice: 100, newPrice: 120 }]);
    expect(result.removed).toEqual(['Cream']);
    expect(result.failed).toEqual(['Soap']);
  });

  it('AC-18a: applies to the cart as it is now, keeping a product added and a quantity changed meanwhile', () => {
    const current = [
      { product: stored5, quantity: 6 },
      { product: stored9, quantity: 1 },
    ];

    const result = applyRefresh(
      current,
      {
        5: { kind: 'ok', product: { ...stored5, retailPrice: '120.00' } },
        8: { kind: 'missing' },
      },
      INSTAGRAM,
    );

    expect(result.cart.map((line) => [line.product.id, line.quantity])).toEqual([
      [5, 6],
      [9, 1],
    ]);
    expect(result.cart[0].product.retailPrice).toBe('120.00');
    expect(result.removed).toEqual([]);
  });
});

describe('isNotFound', () => {
  it('is true only for an ApiError with status 404', () => {
    expect(isNotFound(new ApiError('Not found', 404))).toBe(true);
    expect(isNotFound(new ApiError('Boom', 500))).toBe(false);
    expect(isNotFound(new ApiError('No connection', 0))).toBe(false);
    expect(isNotFound(new Error('404'))).toBe(false);
  });
});
