import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeProduct } from '../test/fixtures';
import type { CartLine } from '../types/cart';
import type { SavedCart } from '../types/savedCart';
import { writeDraft } from '../utils/savedCart';
import { useSavedCart } from './useSavedCart';

const USER = 7;
const NO_DISCOUNT = { mode: 'percent', value: 0 } as const;

// Kyiv is UTC+2 in winter: 21:50Z is still 2026-12-10 there, 22:05Z is already 2026-12-11.
const NOON = new Date('2026-12-10T10:00:00Z');
const BEFORE_MIDNIGHT = new Date('2026-12-10T21:50:00Z');
const AFTER_MIDNIGHT = new Date('2026-12-10T22:05:00Z');

const line = (id: number, quantity = 1): CartLine => ({ product: makeProduct({ id, name: `P${id}` }), quantity });

const ids = (cart: CartLine[]): number[] => cart.map((item) => item.product.id);

const stored = (userId = USER): SavedCart | null => {
  const raw = window.localStorage.getItem(`crm.cart.${userId}`);
  return raw === null ? null : (JSON.parse(raw) as SavedCart);
};

const seed = (cart: CartLine[], day = '2026-12-10'): void => {
  writeDraft(USER, { version: 1, day, cart, phone: '0501234567', discount: { mode: 'percent', value: 10 } });
};

type Hook = ReturnType<typeof useSavedCart>;

beforeEach(() => {
  window.localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOON);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useSavedCart', () => {
  it('AC-1, AC-4: restores a same-day draft with lines, phone and discount', () => {
    seed([line(5, 3), line(8)]);

    const { result } = renderHook(() => useSavedCart(USER));

    expect(result.current.restored).toBe(true);
    expect(result.current.cart.map((item) => [item.product.id, item.quantity])).toEqual([
      [5, 3],
      [8, 1],
    ]);
    expect(result.current.phone).toBe('0501234567');
    expect(result.current.discount).toEqual({ mode: 'percent', value: 10 });
  });

  it('AC-3: another user starts empty and does not read this user draft', () => {
    seed([line(5)]);

    const { result } = renderHook(() => useSavedCart(USER + 1));

    expect(result.current.restored).toBe(false);
    expect(result.current.cart).toEqual([]);
    expect(result.current.phone).toBe('');
  });

  it('AC-10, AC-10a: the first product creates the draft with current phone and discount; later changes rewrite it', () => {
    const { result } = renderHook(() => useSavedCart(USER));
    act(() => result.current.setPhone('0991112233'));
    act(() => result.current.setDiscount({ mode: 'amount', value: 50 }));
    expect(stored()).toBeNull();

    act(() => result.current.setCart([line(5)]));
    expect(stored()).toMatchObject({
      version: 1,
      day: '2026-12-10',
      phone: '0991112233',
      discount: { mode: 'amount', value: 50 },
    });
    expect(ids(stored()?.cart ?? [])).toEqual([5]);

    act(() => result.current.setCart((prev) => prev.map((item) => ({ ...item, quantity: 4 }))));
    expect(stored()?.cart[0].quantity).toBe(4);

    act(() => result.current.setPhone((prev) => `${prev}0`));
    expect(stored()?.phone).toBe('09911122330');

    act(() => result.current.setDiscount({ mode: 'percent', value: 15 }));
    expect(stored()?.discount).toEqual({ mode: 'percent', value: 15 });
  });

  it('AC-23: an open receipt stays after midnight without a write; a change then stamps the new day', () => {
    vi.setSystemTime(BEFORE_MIDNIGHT);
    const { result } = renderHook(() => useSavedCart(USER));
    act(() => result.current.setCart([line(5)]));
    expect(stored()?.day).toBe('2026-12-10');

    vi.setSystemTime(AFTER_MIDNIGHT);
    expect(result.current.cart).toHaveLength(1);
    expect(stored()?.day).toBe('2026-12-10');

    act(() => result.current.setPhone('0501234567'));
    expect(stored()?.day).toBe('2026-12-11');
  });

  it('AC-10b: removing the last line removes the draft; phone and discount stay on screen but are not saved', () => {
    seed([line(5)]);
    const { result } = renderHook(() => useSavedCart(USER));

    act(() => result.current.setCart([]));
    expect(stored()).toBeNull();
    expect(result.current.phone).toBe('0501234567');
    expect(result.current.discount).toEqual({ mode: 'percent', value: 10 });

    act(() => result.current.setPhone('0001'));
    act(() => result.current.setDiscount({ mode: 'amount', value: 5 }));
    expect(stored()).toBeNull();
  });

  it('AC-13: clear empties cart, phone and discount and removes the draft', () => {
    seed([line(5)]);
    const { result } = renderHook(() => useSavedCart(USER));

    act(() => result.current.clear());

    expect(result.current.cart).toEqual([]);
    expect(result.current.phone).toBe('');
    expect(result.current.discount).toEqual(NO_DISCOUNT);
    expect(stored()).toBeNull();
  });

  it('AC-12, AC-10c: startPayment removes the draft and returns a ticket; edits while paying write nothing', () => {
    const { result } = renderHook(() => useSavedCart(USER));
    act(() => result.current.setCart([line(5, 2)]));
    act(() => result.current.setPhone('0501234567'));

    let ticket: ReturnType<Hook['startPayment']> | undefined;
    act(() => {
      ticket = result.current.startPayment();
    });

    expect(stored()).toBeNull();
    expect(ticket?.userId).toBe(USER);
    expect(ticket?.draft.cart[0].quantity).toBe(2);
    expect(ticket?.draft.phone).toBe('0501234567');
    expect(result.current.cart).toHaveLength(1);

    act(() => result.current.setCart((prev) => [...prev, line(8)]));
    act(() => result.current.setPhone('999'));
    expect(stored()).toBeNull();
  });

  it('AC-12a: a failed payment writes the receipt back with its old day stamp, screen unchanged, writes resume', () => {
    vi.setSystemTime(BEFORE_MIDNIGHT);
    const { result } = renderHook(() => useSavedCart(USER));
    act(() => result.current.setCart([line(5, 2)]));
    let ticket!: ReturnType<Hook['startPayment']>;
    act(() => {
      ticket = result.current.startPayment();
    });
    act(() => result.current.setCart((prev) => [...prev, line(8)]));
    vi.setSystemTime(AFTER_MIDNIGHT);

    act(() => result.current.finishPayment(ticket, false));

    expect(stored()?.day).toBe('2026-12-10');
    expect(ids(stored()?.cart ?? [])).toEqual([5]);
    expect(ids(result.current.cart)).toEqual([5, 8]);

    act(() => result.current.setPhone('0501234567'));
    expect(ids(stored()?.cart ?? [])).toEqual([5, 8]);
    expect(stored()?.day).toBe('2026-12-11');
  });

  it('AC-12a: a failed payment keeps a newer draft of that user', () => {
    const { result } = renderHook(() => useSavedCart(USER));
    act(() => result.current.setCart([line(5)]));
    let ticket!: ReturnType<Hook['startPayment']>;
    act(() => {
      ticket = result.current.startPayment();
    });
    seed([line(99)]);

    act(() => result.current.finishPayment(ticket, false));

    expect(ids(stored()?.cart ?? [])).toEqual([99]);
  });

  it('AC-12a, AC-11: finishing after unmount writes back under the ticket user on failure and nothing on success', () => {
    const first = renderHook(() => useSavedCart(USER));
    act(() => first.result.current.setCart([line(5)]));
    let ticket!: ReturnType<Hook['startPayment']>;
    act(() => {
      ticket = first.result.current.startPayment();
    });
    const finishPayment = first.result.current.finishPayment;
    first.unmount();

    // Another user is logged in by the time the request fails.
    const other = renderHook(() => useSavedCart(USER + 1));
    act(() => finishPayment(ticket, false));
    expect(ids(stored(USER)?.cart ?? [])).toEqual([5]);
    expect(stored(USER + 1)).toBeNull();
    other.unmount();

    window.localStorage.removeItem(`crm.cart.${USER}`);
    act(() => finishPayment(ticket, true));
    expect(stored()).toBeNull();
  });

  it('sales-channels AC-9: a percent that arrives after unmount does not write the old receipt over a newer one', () => {
    const first = renderHook(() => useSavedCart(USER));
    act(() => first.result.current.setCart([line(5)]));
    const { setSurchargePercent } = first.result.current;
    first.unmount();
    const second = renderHook(() => useSavedCart(USER));
    act(() => second.result.current.setCart([line(9)]));

    act(() => setSurchargePercent(12));

    expect(ids(stored()?.cart ?? [])).toEqual([9]);
  });

  it('AC-11: a successful payment empties cart, phone and discount and writes no draft', () => {
    const { result } = renderHook(() => useSavedCart(USER));
    act(() => result.current.setCart([line(5)]));
    act(() => result.current.setPhone('0501234567'));
    let ticket!: ReturnType<Hook['startPayment']>;
    act(() => {
      ticket = result.current.startPayment();
    });

    act(() => result.current.finishPayment(ticket, true));

    expect(result.current.cart).toEqual([]);
    expect(result.current.phone).toBe('');
    expect(result.current.discount).toEqual(NO_DISCOUNT);
    expect(stored()).toBeNull();
  });

  it('AC-18a: applyRefresh writes the refreshed cart with the stored day stamp, not today', () => {
    vi.setSystemTime(BEFORE_MIDNIGHT);
    seed([line(5), line(8)]);
    const { result } = renderHook(() => useSavedCart(USER));
    vi.setSystemTime(AFTER_MIDNIGHT);

    act(() => result.current.applyRefresh((cart) => cart.filter((item) => item.product.id !== 8)));

    expect(ids(result.current.cart)).toEqual([5]);
    expect(stored()?.day).toBe('2026-12-10');
    expect(ids(stored()?.cart ?? [])).toEqual([5]);
  });

  it('AC-9: a refresh that arrives when the seller already emptied the receipt keeps the typed phone and discount', () => {
    const { result } = renderHook(() => useSavedCart(USER));
    act(() => result.current.setPhone('0991112233'));
    act(() => result.current.setDiscount({ mode: 'amount', value: 50 }));

    act(() => result.current.applyRefresh((cart) => cart));

    expect(result.current.phone).toBe('0991112233');
    expect(result.current.discount).toEqual({ mode: 'amount', value: 50 });
  });

  it('AC-9: applyRefresh to an empty cart clears phone and discount and removes the draft', () => {
    seed([line(5)]);
    const { result } = renderHook(() => useSavedCart(USER));

    act(() => result.current.applyRefresh(() => []));

    expect(result.current.cart).toEqual([]);
    expect(result.current.phone).toBe('');
    expect(result.current.discount).toEqual(NO_DISCOUNT);
    expect(stored()).toBeNull();
  });
});
