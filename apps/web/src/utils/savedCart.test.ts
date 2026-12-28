import type { Product } from '@crm/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CartLine } from '../types/cart';
import type { TillReceipt } from '../types/savedCart';
import { readDraft, removeDraft, toDraft, writeDraft, writeDraftIfAbsent } from './savedCart';

const product: Product = {
  id: 5,
  sku: 'SKU-5',
  barcode: null,
  name: 'Serum',
  brand: null,
  category: null,
  scentNotes: [],
  retailPrice: '100.00',
  stock: 4,
  minStock: 1,
  horoshopId: null,
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
};
const line: CartLine = { product, quantity: 3 };
const noDiscount = { mode: 'percent', value: 0 } as const;

// 12:00 UTC is 14:00 in Kyiv on the same day.
const noon = new Date('2026-12-15T12:00:00Z');
const day = '2026-12-15';
const key = (userId: number) => `crm.cart.${userId}`;

const receipt = (overrides: Partial<TillReceipt>): TillReceipt => ({
  cart: [line],
  phone: '',
  discount: noDiscount,
  channel: 'INSTAGRAM',
  surchargePercent: null,
  ...overrides,
});

const store = (userId: number, value: unknown) => {
  window.localStorage.setItem(key(userId), typeof value === 'string' ? value : JSON.stringify(value));
};
const valid = (overrides: Record<string, unknown> = {}) => ({
  version: 1,
  day,
  cart: [line],
  phone: '0501234567',
  discount: noDiscount,
  ...overrides,
});

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('readDraft and writeDraft', () => {
  it('AC-1: gives back what was written, lines, line discount, receipt discount and phone', () => {
    const lines: CartLine[] = [
      { product, quantity: 3, discount: { mode: 'percent', value: 10 } },
      { product: { ...product, id: 8 }, quantity: 1 },
    ];
    const draft = toDraft(receipt({ cart: lines, phone: '0501234567', discount: { mode: 'amount', value: 50 } }), day);

    writeDraft(7, draft);

    expect(readDraft(7, noon)).toEqual(draft);
  });

  it('AC-3: keeps each user in their own key', () => {
    writeDraft(7, toDraft(receipt({ cart: [line], phone: '0501234567', discount: noDiscount }), day));

    expect(readDraft(8, noon)).toBeNull();
    expect(window.localStorage.getItem(key(7))).not.toBeNull();
  });

  it('returns null when nothing is stored', () => {
    expect(readDraft(7, noon)).toBeNull();
  });

  it('removeDraft deletes the stored draft', () => {
    writeDraft(7, toDraft(receipt({ cart: [line], phone: '', discount: noDiscount }), day));

    removeDraft(7);

    expect(window.localStorage.getItem(key(7))).toBeNull();
  });
});

describe('toDraft', () => {
  it('NFR: never stores cost fields, for any role', () => {
    const withCost = { ...product, purchasePrice: '60.00' };

    const draft = toDraft(
      receipt({ cart: [{ product: withCost, quantity: 1 }], phone: '', discount: noDiscount }),
      day,
    );
    writeDraft(7, draft);

    expect(draft.version).toBe(1);
    expect(draft.cart[0].product).not.toHaveProperty('purchasePrice');
    expect(window.localStorage.getItem(key(7))).not.toContain('purchasePrice');
    expect(window.localStorage.getItem(key(7))).toContain('Serum');
  });
});

describe('day of the draft', () => {
  it('AC-5: a receipt saved at 23:50 Kyiv is dropped and removed at 00:05 Kyiv the next day', () => {
    writeDraft(7, toDraft(receipt({ phone: '0501234567' }), '2026-12-15'));

    expect(readDraft(7, new Date('2026-12-15T21:50:00Z'))).not.toBeNull();
    expect(readDraft(7, new Date('2026-12-15T22:05:00Z'))).toBeNull();
    expect(window.localStorage.getItem(key(7))).toBeNull();
  });

  it('AC-23: reading on the next day without any change gives an empty receipt', () => {
    writeDraft(7, toDraft(receipt({ phone: '' }), '2026-12-15'));

    expect(readDraft(7, new Date('2026-12-16T09:00:00Z'))).toBeNull();
  });
});

describe('broken stored values', () => {
  const cases: Array<[string, unknown]> = [
    ['not valid JSON', '{oops'],
    ['an unknown version', valid({ version: 2 })],
    ['an empty list of lines', valid({ cart: [] })],
    ['a missing phone', { version: 1, day, cart: [line], discount: noDiscount }],
    ['a missing day', valid({ day: undefined })],
    ['quantity 0', valid({ cart: [{ ...line, quantity: 0 }] })],
    ['quantity 1.5', valid({ cart: [{ ...line, quantity: 1.5 }] })],
    ['quantity as a string', valid({ cart: [{ ...line, quantity: '2' }] })],
    ['a line without a product', valid({ cart: [{ quantity: 1 }] })],
    ['an empty product', valid({ cart: [{ quantity: 1, product: {} }] })],
    ['a product without a name', valid({ cart: [{ quantity: 1, product: { ...product, name: undefined } }] })],
    ['a product id as a string', valid({ cart: [{ quantity: 1, product: { ...product, id: '5' } }] })],
    [
      'a product retail price as a number',
      valid({ cart: [{ quantity: 1, product: { ...product, retailPrice: 100 } }] }),
    ],
    ['a product stock as a string', valid({ cart: [{ quantity: 1, product: { ...product, stock: '4' } }] })],
    ['a negative line discount', valid({ cart: [{ ...line, discount: { mode: 'percent', value: -5 } }] })],
    ['a non-finite line discount', valid({ cart: [{ ...line, discount: { mode: 'amount', value: null } }] })],
    ['a negative receipt discount', valid({ discount: { mode: 'amount', value: -1 } })],
    ['a non-finite receipt discount', valid({ discount: { mode: 'percent', value: null } })],
    ['an unknown discount mode', valid({ discount: { mode: 'half', value: 5 } })],
  ];

  it.each(cases)('AC-15: %s gives an empty receipt and the value is removed', (_name, stored) => {
    store(7, stored);

    expect(readDraft(7, noon)).toBeNull();
    expect(window.localStorage.getItem(key(7))).toBeNull();
  });

  it('sales-channels AC-8: a draft saved before channels existed is still read', () => {
    store(7, valid());

    expect(readDraft(7, noon)).toEqual(valid());
  });

  it.each([
    ['an unknown channel', { channel: 'TIKTOK' }],
    ['a percent out of range', { surchargePercent: 101 }],
    ['a negative unit price', { cart: [{ ...line, unitPrice: -1 }] }],
  ])('sales-channels: %s drops the draft', (_name, overrides) => {
    store(7, valid(overrides));

    expect(readDraft(7, noon)).toBeNull();
  });

  it('AC-15a: an out-of-range discount of 150% is a valid shape on a line and on the receipt', () => {
    const stored = valid({
      cart: [{ ...line, discount: { mode: 'percent', value: 150 } }],
      discount: { mode: 'percent', value: 150 },
    });
    store(7, stored);

    const draft = readDraft(7, noon);

    expect(draft?.cart[0].discount).toEqual({ mode: 'percent', value: 150 });
    expect(draft?.discount).toEqual({ mode: 'percent', value: 150 });
  });
});

describe('writeDraftIfAbsent', () => {
  it('AC-12a: writes the draft when the user has none', () => {
    const draft = toDraft(receipt({ cart: [line], phone: '0501234567', discount: noDiscount }), day);

    expect(writeDraftIfAbsent(7, draft)).toBe(true);
    expect(readDraft(7, noon)).toEqual(draft);
  });

  it('AC-12a, AC-22: keeps a draft that is already stored', () => {
    const newer = toDraft(receipt({ cart: [{ ...line, quantity: 9 }], phone: '', discount: noDiscount }), day);
    writeDraft(7, newer);

    const written = writeDraftIfAbsent(
      7,
      toDraft(receipt({ cart: [line], phone: '0501234567', discount: noDiscount }), day),
    );

    expect(written).toBe(false);
    expect(readDraft(7, noon)).toEqual(newer);
  });
});

describe('blocked storage', () => {
  it('AC-16: reading a blocked storage gives an empty receipt without an error', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    expect(readDraft(7, noon)).toBeNull();
  });

  it('AC-16: a broken value in a storage that cannot remove does not throw', () => {
    store(7, '{oops');
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    expect(readDraft(7, noon)).toBeNull();
  });

  it('AC-16: writing, writing if absent and removing do not throw when the storage throws', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const draft = toDraft(receipt({ cart: [line], phone: '', discount: noDiscount }), day);

    expect(() => writeDraft(7, draft)).not.toThrow();
    expect(() => writeDraftIfAbsent(7, draft)).not.toThrow();
    expect(() => removeDraft(7)).not.toThrow();
  });
});
