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
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'crm' },
    });
  });

  it('sends X-Requested-With: crm and keeps Content-Type', async () => {
    fetchMock.mockResolvedValue(Response.json({}));

    await request('/products');

    const headers = fetchMock.mock.calls[0][1].headers;
    expect(headers['X-Requested-With']).toBe('crm');
    expect(headers['Content-Type']).toBe('application/json');
  });

  it('keeps X-Requested-With and Content-Type when the caller passes its own headers', async () => {
    fetchMock.mockResolvedValue(Response.json({}));

    await request('/sales', { method: 'POST', body: '{}', headers: { 'X-Custom': '1' } });

    const headers = fetchMock.mock.calls[0][1].headers;
    expect(headers['X-Requested-With']).toBe('crm');
    expect(headers['Content-Type']).toBe('application/json');
    expect(headers['X-Custom']).toBe('1');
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
