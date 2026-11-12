import { beforeEach, describe, expect, it, vi } from 'vitest';
import { request } from './request';

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockReset();
});

describe('request', () => {
  it('prefixes /api and returns the JSON body', async () => {
    fetchMock.mockResolvedValue(Response.json({ ok: true }));

    await expect(request('/health')).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith('/api/health', {
      headers: { 'Content-Type': 'application/json' },
    });
  });

  it('passes method and body', async () => {
    fetchMock.mockResolvedValue(Response.json({}));

    await request('/sales', { method: 'POST', body: '{}' });

    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'POST', body: '{}' });
  });

  it('throws the server message on an error response', async () => {
    fetchMock.mockResolvedValue(Response.json({ message: 'Product 5 not found' }, { status: 404 }));

    await expect(request('/products/5')).rejects.toThrow('Product 5 not found');
  });

  it('throws the HTTP status when the error has no JSON body', async () => {
    fetchMock.mockResolvedValue(new Response('oops', { status: 500 }));

    await expect(request('/products')).rejects.toThrow('HTTP 500');
  });
});
