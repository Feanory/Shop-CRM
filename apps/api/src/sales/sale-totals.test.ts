import { describe, expect, it } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { expectCoded } from '../test/expect-coded.js';
import { calculateSaleTotals, type PricedProduct } from './sale-totals.js';

function product(id: number, price: string, isActive = true): PricedProduct {
  return { id, name: `Product ${id}`, isActive, retailPrice: new Prisma.Decimal(price) };
}

const products = new Map([
  [1, product(1, '199.90')],
  [2, product(2, '0.10')],
]);

describe('calculateSaleTotals', () => {
  describe('sales channels', () => {
    const cream = new Map([[3, product(3, '500.00')]]);
    const tenPercent = new Prisma.Decimal(10);
    const line = { productId: 3, quantity: 2 };

    it.each([
      // name, line, receipt discount, percent; stored price, discount, total
      [
        'AC-5: line discount from the Horoshop price',
        { ...line, discountPercent: 5 },
        {},
        10,
        '550.00',
        '55.00',
        '1045.00',
      ],
      [
        'AC-5: receipt discount after the surcharge',
        { ...line, quantity: 1 },
        { percent: 5 },
        10,
        '550.00',
        '27.50',
        '522.50',
      ],
      ['AC-3: a typed price beats the automatic one', { ...line, unitPrice: 520 }, {}, 10, '520.00', '0.00', '1040.00'],
      ['AC-6: below the base price is a discount', { ...line, unitPrice: 450 }, {}, 0, '500.00', '100.00', '900.00'],
      ['AC-6: with 10% on top', { ...line, unitPrice: 450, discountPercent: 10 }, {}, 0, '500.00', '190.00', '810.00'],
    ])('%s', (_name, saleLine, receiptDiscount, percent, price, discount, total) => {
      const totals = calculateSaleTotals([saleLine], cream, receiptDiscount, new Prisma.Decimal(percent));

      expect(totals.lines[0].basePrice.toFixed(2)).toBe('500.00');
      expect(totals.lines[0].price.toFixed(2)).toBe(price);
      expect(totals.lines[0].discount.toFixed(2)).toBe(discount);
      expect(totals.discount.toFixed(2)).toBe(discount);
      expect(totals.total.toFixed(2)).toBe(total);
      expect(totals.subtotal.sub(totals.discount).eq(totals.total)).toBe(true);
    });

    it('AC-6: refuses a discount above the sum at the typed price, not at the base price', async () => {
      await expectCoded(
        () => calculateSaleTotals([{ ...line, unitPrice: 450, discount: 900.01 }], cream),
        'DISCOUNT_EXCEEDS_LINE',
        { name: 'Product 3' },
      );
    });

    it('AC-10: refuses a line shown with another base price, also with a typed price', async () => {
      await expectCoded(
        () => calculateSaleTotals([{ ...line, basePrice: 490, unitPrice: 520 }], cream, {}, tenPercent),
        'PRICES_CHANGED',
      );
    });
  });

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

  it('rejects an amount and a percent together with DISCOUNT_AMOUNT_AND_PERCENT', async () => {
    await expectCoded(
      () => calculateSaleTotals([{ productId: 1, quantity: 1 }], products, { amount: 5, percent: 5 }),
      'DISCOUNT_AMOUNT_AND_PERCENT',
    );
  });

  it('rejects a discount bigger than the subtotal with DISCOUNT_EXCEEDS_SUBTOTAL', async () => {
    await expectCoded(
      () => calculateSaleTotals([{ productId: 2, quantity: 1 }], products, { amount: 1 }),
      'DISCOUNT_EXCEEDS_SUBTOTAL',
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
      {
        productId: 1,
        quantity: 3,
        price: new Prisma.Decimal('199.90'),
        basePrice: new Prisma.Decimal('199.90'),
        discount: new Prisma.Decimal(0),
      },
    ]);
  });

  it('rejects a line discount bigger than the line sum with DISCOUNT_EXCEEDS_LINE', async () => {
    await expectCoded(
      () => calculateSaleTotals([{ productId: 2, quantity: 1, discount: 0.2 }], products),
      'DISCOUNT_EXCEEDS_LINE',
      { name: 'Product 2' },
    );
  });

  it('rejects a receipt discount bigger than what is left after line discounts', async () => {
    await expectCoded(
      () => calculateSaleTotals([{ productId: 1, quantity: 1, discountPercent: 100 }], products, { amount: 1 }),
      'DISCOUNT_EXCEEDS_SUBTOTAL',
    );
  });

  it('rejects an unknown product with PRODUCT_NOT_FOUND (404)', async () => {
    await expectCoded(() => calculateSaleTotals([{ productId: 99, quantity: 1 }], products), 'PRODUCT_NOT_FOUND', {
      id: 99,
    });
  });

  it('AC-13: prices a line without any stock check (quantity is not compared with stock)', () => {
    // The product has no stock field any more: a sale of 5 must not be rejected.
    const totals = calculateSaleTotals([{ productId: 2, quantity: 5 }], products);

    expect(totals.total.toFixed(2)).toBe('0.50');
    expect(totals.lines[0].quantity).toBe(5);
  });

  it('AC-14: does not throw "Not enough stock" even if the product still carries a smaller stock', () => {
    const withStock = { ...product(4, '10.00'), stock: 1 } as PricedProduct;

    const totals = calculateSaleTotals([{ productId: 4, quantity: 3 }], new Map([[4, withStock]]));

    expect(totals.total.toFixed(2)).toBe('30.00');
  });

  it('rejects an archived product with PRODUCT_ARCHIVED (400)', async () => {
    const archived = new Map([[7, { ...product(7, '10.00', false), name: 'Мус Old' }]]);

    await expectCoded(() => calculateSaleTotals([{ productId: 7, quantity: 1 }], archived), 'PRODUCT_ARCHIVED', {
      name: 'Мус Old',
    });
  });

  it('an archived product in a receipt with an active one rejects the whole receipt', async () => {
    const mixed = new Map([...products, [7, { ...product(7, '10.00', false), name: 'Мус Old' }]]);

    await expectCoded(
      () =>
        calculateSaleTotals(
          [
            { productId: 1, quantity: 1 },
            { productId: 7, quantity: 1 },
          ],
          mixed,
        ),
      'PRODUCT_ARCHIVED',
      { name: 'Мус Old' },
    );
  });

  it('an unknown product is 404 before an archived one is reported', async () => {
    const archived = new Map([[7, { ...product(7, '10.00', false), name: 'Мус Old' }]]);

    await expectCoded(
      () =>
        calculateSaleTotals(
          [
            { productId: 99, quantity: 1 },
            { productId: 7, quantity: 1 },
          ],
          archived,
        ),
      'PRODUCT_NOT_FOUND',
      { id: 99 },
    );
  });

  it('checks archived before discounts: archived product with a too big discount gives the archive error', async () => {
    const archived = new Map([[7, { ...product(7, '10.00', false), name: 'Мус Old' }]]);

    await expectCoded(
      () => calculateSaleTotals([{ productId: 7, quantity: 1, discount: 999 }], archived),
      'PRODUCT_ARCHIVED',
      { name: 'Мус Old' },
    );
  });
});
