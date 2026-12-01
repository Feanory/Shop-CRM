import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCrmGet, summaryPath } from './crm-api.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('createCrmGet', () => {
  it('reads JSON from the API', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json([{ id: 1 }]));
    vi.stubGlobal('fetch', fetchMock);

    const get = createCrmGet('http://crm/api');

    await expect(get('/products?q=')).resolves.toEqual([{ id: 1 }]);
    expect(fetchMock).toHaveBeenCalledWith('http://crm/api/products?q=');
  });

  it('throws with status and body on an error response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('down', { status: 503 })));

    const get = createCrmGet('http://crm/api');

    await expect(get('/reports/low-stock')).rejects.toThrow('CRM API 503: down');
  });

  it('AC-33: sends the X-Api-Token header when a token is given', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json([]));
    vi.stubGlobal('fetch', fetchMock);

    const get = createCrmGet('http://crm/api', { token: 'secret-token' });
    await get('/products?q=');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://crm/api/products?q=');
    expect(new Headers(init?.headers).get('X-Api-Token')).toBe('secret-token');
  });

  it('AC-33: sends no X-Api-Token header without a token', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json([]));
    vi.stubGlobal('fetch', fetchMock);

    const get = createCrmGet('http://crm/api');
    await get('/products?q=');

    const init = fetchMock.mock.calls[0][1];
    expect(new Headers(init?.headers).has('X-Api-Token')).toBe(false);
  });

  it('sends basic auth for the nginx in front of the API when credentials are given', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json([]));
    vi.stubGlobal('fetch', fetchMock);

    const get = createCrmGet('http://crm/api', { token: 'secret-token', basicAuth: 'crm:pa:ss' });
    await get('/products?q=');

    const headers = new Headers(fetchMock.mock.calls[0][1]?.headers);
    expect(headers.get('Authorization')).toBe(`Basic ${Buffer.from('crm:pa:ss').toString('base64')}`);
    expect(headers.get('X-Api-Token')).toBe('secret-token');
  });

  it('sends no Authorization header without basic auth credentials', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json([]));
    vi.stubGlobal('fetch', fetchMock);

    const get = createCrmGet('http://crm/api', { token: 'secret-token' });
    await get('/products?q=');

    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).has('Authorization')).toBe(false);
  });

  it('AC-35: turns a 401 response into a CRM API 401 error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('Unauthorized', { status: 401 })));

    const get = createCrmGet('http://crm/api', { token: 'bad-token' });

    await expect(get('/reports/summary?')).rejects.toThrow('CRM API 401: Unauthorized');
  });
});

describe('summaryPath', () => {
  it('adds only the given dates', () => {
    expect(summaryPath()).toBe('/reports/summary?');
    expect(summaryPath('2026-11-01')).toBe('/reports/summary?from=2026-11-01');
    expect(summaryPath('2026-11-01', '2026-11-30')).toBe('/reports/summary?from=2026-11-01&to=2026-11-30');
  });
});
