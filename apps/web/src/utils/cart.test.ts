import { describe, expect, it } from 'vitest';
import { makeProduct } from '../test/fixtures';
import {
  addToCart,
  cartTotal,
  changeQuantity,
  hasInvalidLineDiscount,
  hasReceiptContent,
  isLineDiscountValid,
  isShort,
  lineDiscount,
  lineSubtotal,
  lineTotal,
  setLineDiscount,
  toSaleItems,
} from './cart';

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
    expect(lineTotal({ product: cream, quantity: 2 }, 0)).toBe(241);
  });

  it('cartTotal sums all lines', () => {
    expect(
      cartTotal(
        [
          { product: soap, quantity: 2 },
          { product: cream, quantity: 1 },
        ],
        0,
      ),
    ).toBe(220.5);
  });

  it('cartTotal of an empty cart is 0', () => {
    expect(cartTotal([], 0)).toBe(0);
  });

  it('cartTotal subtracts line discounts', () => {
    expect(
      cartTotal(
        [
          { product: soap, quantity: 2, discount: { mode: 'amount', value: 10 } },
          { product: cream, quantity: 1 },
        ],
        0,
      ),
    ).toBe(210.5);
  });
});

describe('line discounts', () => {
  const discounted = { product: cream, quantity: 2, discount: { mode: 'percent' as const, value: 10 } };

  it('lineTotal is the sum after the line discount', () => {
    expect(lineSubtotal(discounted, 0)).toBe(241);
    expect(lineDiscount(discounted, 0)).toBe(24.1);
    expect(lineTotal(discounted, 0)).toBeCloseTo(216.9);
  });

  it('ignores an invalid line discount in the totals', () => {
    const tooBig = { product: soap, quantity: 1, discount: { mode: 'amount' as const, value: 60 } };

    expect(isLineDiscountValid(tooBig, 0)).toBe(false);
    expect(lineDiscount(tooBig, 0)).toBe(0);
    expect(hasInvalidLineDiscount([tooBig], 0)).toBe(true);
    expect(hasInvalidLineDiscount([discounted], 0)).toBe(false);
  });

  it('setLineDiscount changes only the given product', () => {
    const cart = [
      { product: soap, quantity: 1 },
      { product: cream, quantity: 1 },
    ];

    expect(setLineDiscount(cart, 2, { mode: 'amount', value: 5 })).toEqual([
      { product: soap, quantity: 1 },
      { product: cream, quantity: 1, discount: { mode: 'amount', value: 5 } },
    ]);
  });

  it('changeQuantity keeps the line discount', () => {
    expect(changeQuantity([discounted], 2, 1)[0].discount).toEqual({ mode: 'percent', value: 10 });
  });
});

describe('toSaleItems', () => {
  it('sends the product id, the quantity and the base price the till showed', () => {
    expect(toSaleItems([{ product: soap, quantity: 2 }])).toEqual([
      { productId: 1, quantity: 2, basePrice: Number(soap.retailPrice) },
    ]);
  });

  it('sends line discounts as amount or percent', () => {
    expect(
      toSaleItems([
        { product: soap, quantity: 1, discount: { mode: 'percent', value: 10 } },
        { product: cream, quantity: 1, discount: { mode: 'amount', value: 5 } },
      ]),
    ).toEqual([
      { productId: 1, quantity: 1, basePrice: Number(soap.retailPrice), discountPercent: 10 },
      { productId: 2, quantity: 1, basePrice: Number(cream.retailPrice), discount: 5 },
    ]);
  });
});

describe('isShort', () => {
  const lineOf = (stock: number, quantity: number) => ({ product: makeProduct({ id: 3, stock }), quantity });

  it('AC-12: is false when the quantity equals the stock', () => {
    expect(isShort(lineOf(2, 2))).toBe(false);
  });

  it('AC-12: is true when the quantity is above the stock', () => {
    expect(isShort(lineOf(2, 3))).toBe(true);
  });

  it('AC-11: is true for 1 piece with stock 0', () => {
    expect(isShort(lineOf(0, 1))).toBe(true);
  });

  it('AC-12a: is true for 1 piece with stock -1', () => {
    expect(isShort(lineOf(-1, 1))).toBe(true);
  });
});

describe('hasReceiptContent', () => {
  const none = { mode: 'percent' as const, value: 0 };

  it('AC-14: is false with no lines, no phone and a zero discount in either mode', () => {
    expect(hasReceiptContent([], '', none)).toBe(false);
    expect(hasReceiptContent([], '', { mode: 'amount', value: 0 })).toBe(false);
  });

  it('AC-14: is true with a line, a phone or a non-zero discount alone', () => {
    expect(hasReceiptContent([{ product: soap, quantity: 1 }], '', none)).toBe(true);
    expect(hasReceiptContent([], '0501234567', none)).toBe(true);
    expect(hasReceiptContent([], '', { mode: 'percent', value: 5 })).toBe(true);
    expect(hasReceiptContent([], '', { mode: 'amount', value: 10 })).toBe(true);
  });
});
