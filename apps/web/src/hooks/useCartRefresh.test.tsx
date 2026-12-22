import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getProduct } from '../api/products';
import { ApiError } from '../api/request';
import { makeProduct } from '../test/fixtures';
import type { CartLine } from '../types/cart';
import { formatMoney } from '../utils/money';
import { notifyWarning } from '../utils/notify';
import { writeDraft } from '../utils/savedCart';
import { kyivDay } from '../utils/date';
import { useCartRefresh } from './useCartRefresh';
import { useSavedCart } from './useSavedCart';

vi.mock('../api/products', () => ({ getProduct: vi.fn() }));
vi.mock('../utils/notify', () => ({ notifyWarning: vi.fn(), notifyError: vi.fn(), notifySuccess: vi.fn() }));

const USER = 7;

const line = (id: number, retailPrice = '100.00', quantity = 1): CartLine => ({
  product: makeProduct({ id, name: `P${id}`, retailPrice }),
  quantity,
});

const seed = (cart: CartLine[]): void => {
  writeDraft(USER, {
    version: 1,
    day: kyivDay(),
    cart,
    phone: '0501234567',
    discount: { mode: 'percent', value: 10 },
  });
};

const mountBoth = () =>
  renderHook(() => {
    const saved = useSavedCart(USER);
    const refresh = useCartRefresh({ restored: saved.restored, cart: saved.cart, applyRefresh: saved.applyRefresh });
    return { saved, refresh };
  });

const warnings = (): string[] => vi.mocked(notifyWarning).mock.calls.map(([message]) => message);

beforeEach(() => {
  window.localStorage.clear();
  vi.mocked(getProduct).mockReset();
  vi.mocked(notifyWarning).mockReset();
});

describe('useCartRefresh', () => {
  it('does not request anything and is not refreshing on a fresh receipt', () => {
    const { result } = mountBoth();

    expect(result.current.refresh.refreshing).toBe(false);
    expect(getProduct).not.toHaveBeenCalled();
    expect(notifyWarning).not.toHaveBeenCalled();
  });

  it('AC-18: refreshing is true from the first render with the stored receipt visible, false after all settle', async () => {
    seed([line(5), line(8)]);
    let finish: (value: ReturnType<typeof makeProduct>) => void = () => {};
    vi.mocked(getProduct).mockImplementation((id) =>
      id === 5
        ? new Promise((resolve) => {
            finish = resolve;
          })
        : Promise.reject(new ApiError('boom', 500)),
    );

    const { result } = mountBoth();

    expect(result.current.refresh.refreshing).toBe(true);
    expect(result.current.saved.cart).toHaveLength(2);
    expect(getProduct).toHaveBeenCalledTimes(2);

    finish(makeProduct({ id: 5, name: 'P5', retailPrice: '100.00' }));

    await waitFor(() => expect(result.current.refresh.refreshing).toBe(false));
  });

  it('AC-6: one notice lists every changed product with old and new price; unchanged price is not listed', async () => {
    seed([line(5, '100.00'), line(6, '40.00'), line(7, '10.00')]);
    vi.mocked(getProduct).mockImplementation((id) =>
      Promise.resolve(
        makeProduct({
          id,
          name: `P${id}`,
          retailPrice: id === 5 ? '120.00' : id === 6 ? '45.50' : '10.00',
        }),
      ),
    );

    const { result } = mountBoth();
    await waitFor(() => expect(result.current.refresh.refreshing).toBe(false));

    expect(result.current.saved.cart.map((item) => item.product.retailPrice)).toEqual(['120.00', '45.50', '10.00']);
    expect(warnings()).toHaveLength(1);
    const [message] = warnings();
    expect(message).toContain('P5');
    expect(message).toContain(formatMoney('100.00', 'en'));
    expect(message).toContain(formatMoney('120.00', 'en'));
    expect(message).toContain('P6');
    expect(message).toContain(formatMoney('45.50', 'en'));
    expect(message).not.toContain('P7');
  });

  it('AC-8: an archived product and a 404 product are removed, one notice names both, the other line stays', async () => {
    seed([line(5), line(8), line(9)]);
    vi.mocked(getProduct).mockImplementation((id) => {
      if (id === 8) {
        return Promise.reject(new ApiError('not found', 404));
      }
      return Promise.resolve(makeProduct({ id, name: `P${id}`, retailPrice: '100.00', isActive: id !== 5 }));
    });

    const { result } = mountBoth();
    await waitFor(() => expect(result.current.refresh.refreshing).toBe(false));

    expect(result.current.saved.cart.map((item) => item.product.id)).toEqual([9]);
    expect(warnings()).toHaveLength(1);
    expect(warnings()[0]).toContain('P5');
    expect(warnings()[0]).toContain('P8');
  });

  it('AC-9: every product gone -> one notice, empty receipt, phone and discount cleared, draft removed', async () => {
    seed([line(5), line(8)]);
    vi.mocked(getProduct).mockRejectedValue(new ApiError('not found', 404));

    const { result } = mountBoth();
    await waitFor(() => expect(result.current.refresh.refreshing).toBe(false));

    expect(result.current.saved.cart).toEqual([]);
    expect(result.current.saved.phone).toBe('');
    expect(window.localStorage.getItem(`crm.cart.${USER}`)).toBeNull();
    expect(warnings()).toHaveLength(1);
    expect(warnings()[0]).toContain('P5');
    expect(warnings()[0]).toContain('P8');
  });

  it('AC-20: every request fails -> lines unchanged, one warning naming both, refreshing ends, draft kept', async () => {
    seed([line(5), line(8)]);
    vi.mocked(getProduct).mockRejectedValue(new ApiError('boom', 500));

    const { result } = mountBoth();
    await waitFor(() => expect(result.current.refresh.refreshing).toBe(false));

    expect(result.current.saved.cart.map((item) => item.product.id)).toEqual([5, 8]);
    expect(warnings()).toHaveLength(1);
    expect(warnings()[0]).toContain('P5');
    expect(warnings()[0]).toContain('P8');
    expect(window.localStorage.getItem(`crm.cart.${USER}`)).not.toBeNull();
  });

  it('AC-21: 5 updated, 8 removed (404), 9 kept (500) -> one removed notice and one failed notice', async () => {
    seed([line(5, '100.00'), line(8), line(9)]);
    vi.mocked(getProduct).mockImplementation((id) => {
      if (id === 5) {
        return Promise.resolve(makeProduct({ id: 5, name: 'P5', retailPrice: '120.00' }));
      }
      if (id === 8) {
        return Promise.reject(new ApiError('not found', 404));
      }
      return Promise.reject(new ApiError('boom', 500));
    });

    const { result } = mountBoth();
    await waitFor(() => expect(result.current.refresh.refreshing).toBe(false));

    expect(result.current.saved.cart.map((item) => [item.product.id, item.product.retailPrice])).toEqual([
      [5, '120.00'],
      [9, '100.00'],
    ]);
    expect(warnings()).toHaveLength(3);
    expect(warnings().filter((message) => message.includes('P8'))).toHaveLength(1);
    expect(warnings().filter((message) => message.includes('P9'))).toHaveLength(1);
  });

  it('AC-18: a rejected request without a status still ends the refresh', async () => {
    seed([line(5)]);
    vi.mocked(getProduct).mockRejectedValue(new Error('network down'));

    const { result } = mountBoth();
    await waitFor(() => expect(result.current.refresh.refreshing).toBe(false));

    expect(result.current.saved.cart).toHaveLength(1);
  });

  it('runs once per mount; a second mount reads the refreshed draft and shows no second notice', async () => {
    seed([line(5, '100.00')]);
    vi.mocked(getProduct).mockResolvedValue(makeProduct({ id: 5, name: 'P5', retailPrice: '120.00' }));

    const first = mountBoth();
    await waitFor(() => expect(first.result.current.refresh.refreshing).toBe(false));
    expect(warnings()).toHaveLength(1);
    first.rerender();
    expect(getProduct).toHaveBeenCalledTimes(1);
    first.unmount();

    const second = mountBoth();
    await waitFor(() => expect(second.result.current.refresh.refreshing).toBe(false));

    expect(second.result.current.saved.cart[0].product.retailPrice).toBe('120.00');
    expect(warnings()).toHaveLength(1);
  });
});
