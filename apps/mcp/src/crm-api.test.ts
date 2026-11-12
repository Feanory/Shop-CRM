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
});

describe('summaryPath', () => {
  it('adds only the given dates', () => {
    expect(summaryPath()).toBe('/reports/summary?');
    expect(summaryPath('2026-11-01')).toBe('/reports/summary?from=2026-11-01');
    expect(summaryPath('2026-11-01', '2026-11-30')).toBe('/reports/summary?from=2026-11-01&to=2026-11-30');
  });
});
