import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { notifyError } from '../utils/notify';
import { useLoad } from './useLoad';

vi.mock('../utils/notify', () => ({ notifyError: vi.fn() }));

beforeEach(() => {
  vi.mocked(notifyError).mockReset();
});

describe('useLoad', () => {
  it('loads data and clears the loading flag', async () => {
    const { result } = renderHook(() => useLoad(() => Promise.resolve(42), []));

    expect(result.current).toEqual({ data: null, loading: true });
    await waitFor(() => expect(result.current).toEqual({ data: 42, loading: false }));
  });

  it('reloads when deps change and keeps the old data meanwhile', async () => {
    const load = vi.fn((value: number) => Promise.resolve(value * 10));
    const { result, rerender } = renderHook(({ value }) => useLoad(() => load(value), [value]), {
      initialProps: { value: 1 },
    });
    await waitFor(() => expect(result.current.data).toBe(10));

    rerender({ value: 2 });
    expect(result.current).toEqual({ data: 10, loading: true });

    await waitFor(() => expect(result.current).toEqual({ data: 20, loading: false }));
  });

  it('ignores an outdated answer', async () => {
    let resolveFirst: (value: string) => void = () => {};
    const first = new Promise<string>((resolve) => {
      resolveFirst = resolve;
    });
    const { result, rerender } = renderHook(({ request }) => useLoad(() => request, [request]), {
      initialProps: { request: first },
    });

    rerender({ request: Promise.resolve('second') });
    await waitFor(() => expect(result.current.data).toBe('second'));
    resolveFirst('first');
    await first;

    expect(result.current.data).toBe('second');
  });

  it('reports errors', async () => {
    const error = new Error('HTTP 500');
    const { result } = renderHook(() => useLoad(() => Promise.reject(error), []));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(notifyError).toHaveBeenCalledWith(error);
  });
});
