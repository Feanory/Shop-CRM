import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { createValidationPipe } from '../common/validation-errors.js';
import { UpdateChannelSurchargeDto } from './channel-surcharge.dto.js';
import { CreateSaleDto, CreateSaleReturnDto } from './sales.dto.js';

function invalidFields(body: object): string[] {
  return validateSync(plainToInstance(CreateSaleDto, body)).map((error) => error.property);
}

describe('CreateSaleDto', () => {
  it.each([
    ['Horoshop with the percent', { channel: 'HOROSHOP', surchargePercent: 12.5 }, {}, []],
    ['Horoshop without the percent', { channel: 'HOROSHOP' }, {}, ['surchargePercent']],
    ['an unknown channel', { channel: 'TIKTOK' }, {}, ['channel']],
    ['the highest unit price', {}, { unitPrice: 999999.99 }, []],
    ['a unit price above the limit', {}, { unitPrice: 1000000 }, ['items']],
    ['a negative unit price', {}, { unitPrice: -1 }, ['items']],
    ['a unit price with 3 decimals', {}, { unitPrice: 10.555 }, ['items']],
    ['a null unit price', {}, { unitPrice: null }, ['items']],
    ['a null base price', {}, { basePrice: null }, ['items']],
  ])('sales-channels AC-3, AC-10: %s', (_name, sale, item, invalid) => {
    const body = { ...sale, items: [{ productId: 1, quantity: 1, ...item }], paymentMethod: 'CASH' };
    expect(invalidFields(body)).toEqual(invalid);
  });

  it('accepts a valid sale', () => {
    const body = { items: [{ productId: 1, quantity: 2 }], paymentMethod: 'CASH', discount: 10 };
    expect(invalidFields(body)).toEqual([]);
  });

  it('requires at least one item', () => {
    expect(invalidFields({ items: [], paymentMethod: 'CASH' })).toEqual(['items']);
  });

  it('allows only CASH or CARD', () => {
    expect(invalidFields({ items: [{ productId: 1, quantity: 1 }], paymentMethod: 'BITCOIN' })).toEqual([
      'paymentMethod',
    ]);
  });

  it('rejects a negative discount and a zero quantity', () => {
    const body = { items: [{ productId: 1, quantity: 0 }], paymentMethod: 'CARD', discount: -5 };
    expect(invalidFields(body)).toEqual(['items', 'discount']);
  });

  it('accepts a percent discount from 0 to 100', () => {
    const body = { items: [{ productId: 1, quantity: 1 }], paymentMethod: 'CASH', discountPercent: 100 };
    expect(invalidFields(body)).toEqual([]);
  });

  it('validates line discounts', () => {
    const valid = { items: [{ productId: 1, quantity: 1, discountPercent: 15 }], paymentMethod: 'CASH' };
    const invalid = { items: [{ productId: 1, quantity: 1, discountPercent: 150 }], paymentMethod: 'CASH' };

    expect(invalidFields(valid)).toEqual([]);
    expect(invalidFields(invalid)).toEqual(['items']);
  });

  it('rejects a percent discount above 100', () => {
    const body = { items: [{ productId: 1, quantity: 1 }], paymentMethod: 'CASH', discountPercent: 101 };
    expect(invalidFields(body)).toEqual(['discountPercent']);
  });
});

describe('UpdateChannelSurchargeDto', () => {
  it.each([
    [0, true],
    [12.75, true],
    [100, true],
    [-1, false],
    [100.01, false],
    [12.345, false],
  ])('sales-channels AC-9: percent %s is accepted: %s', (percent, accepted) => {
    const errors = validateSync(plainToInstance(UpdateChannelSurchargeDto, { percent }));
    expect(errors.length === 0).toBe(accepted);
  });
});

describe('CreateSaleReturnDto', () => {
  const pipe = createValidationPipe();
  const run = (body: object) =>
    pipe.transform(body, { type: 'body', metatype: CreateSaleReturnDto }) as Promise<CreateSaleReturnDto>;

  it('AC-11: keeps items and comment through the global whitelist pipe', async () => {
    const body = { items: [{ saleItemId: 501, quantity: 1 }], comment: 'Алергія' };

    const result = await run(body);

    expect(result.items).toEqual([{ saleItemId: 501, quantity: 1 }]);
    expect(result.comment).toBe('Алергія');
  });

  it('AC-12: lets invalid shapes through unchanged, the service validates them', async () => {
    const body = {
      items: [
        { saleItemId: 501, quantity: 0.5 },
        { saleItemId: 501, quantity: 0 },
      ],
      comment: 'x'.repeat(501),
    };

    const result = await run(body);

    expect(result.items).toEqual(body.items);
    expect(result.comment).toBe(body.comment);
  });

  it('AC-11: does not reject an empty or missing items list', async () => {
    const empty = await run({ items: [] });
    expect(empty.items).toEqual([]);
    await expect(run({})).resolves.toBeDefined();
  });

  it('keeps a non-string comment and non-array items for the service to reject', async () => {
    const result = await run({ items: 'nope', comment: 5 });

    expect(result.items).toBe('nope');
    expect(result.comment).toBe(5);
  });

  it('strips unknown top-level fields', async () => {
    const result = await run({ items: [{ saleItemId: 1, quantity: 1 }], total: '999.00', saleId: 9 });

    expect(result).not.toHaveProperty('total');
    expect(result).not.toHaveProperty('saleId');
    expect(result.items).toEqual([{ saleItemId: 1, quantity: 1 }]);
  });

  it('produces no validation errors for those shapes', () => {
    const errors = validateSync(
      plainToInstance(CreateSaleReturnDto, { items: [{ saleItemId: 1, quantity: 0.5 }], comment: 5 }),
      { whitelist: true },
    );
    expect(errors).toEqual([]);
  });
});
