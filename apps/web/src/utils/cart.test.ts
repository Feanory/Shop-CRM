import { describe, expect, it } from 'vitest';
import { makeProduct } from '../test/fixtures';
import { addToCart, cartTotal, changeQuantity, lineTotal, toSaleItems } from './cart';

const soap = makeProduct({ id: 1, retailPrice: '50.00' });
const cream = makeProduct({ id: 2, retailPrice: '120.50' });

describe('addToCart', () => {
  it('adds a new line with quantity 1', () => {
    expect(addToCart([], soap)).toEqual([{ product: soap, quantity: 1 }]);
  });

  it('increases the quantity when the product is already in the cart', () => {
    const cart = addToCart(addToCart([], soap), soap);

    expect(cart).toEqual([{ product: soap, quantity: 2 }]);
  });

  it('does not change the original cart', () => {
    const cart = [{ product: soap, quantity: 1 }];

    addToCart(cart, soap);

    expect(cart[0].quantity).toBe(1);
  });
});

describe('changeQuantity', () => {
  const cart = [
    { product: soap, quantity: 1 },
    { product: cream, quantity: 3 },
  ];

  it('changes only the given product', () => {
    expect(changeQuantity(cart, 2, -1)).toEqual([
      { product: soap, quantity: 1 },
      { product: cream, quantity: 2 },
    ]);
  });

  it('removes a line that drops to zero', () => {
    expect(changeQuantity(cart, 1, -1)).toEqual([{ product: cream, quantity: 3 }]);
  });
});

describe('totals', () => {
  it('lineTotal is price × quantity', () => {
    expect(lineTotal({ product: cream, quantity: 2 })).toBe(241);
  });

  it('cartTotal sums all lines', () => {
    expect(
      cartTotal([
        { product: soap, quantity: 2 },
        { product: cream, quantity: 1 },
      ]),
    ).toBe(220.5);
  });

  it('cartTotal of an empty cart is 0', () => {
    expect(cartTotal([])).toBe(0);
  });
});

describe('toSaleItems', () => {
  it('keeps only product id and quantity', () => {
    expect(toSaleItems([{ product: soap, quantity: 2 }])).toEqual([{ productId: 1, quantity: 2 }]);
  });
});
