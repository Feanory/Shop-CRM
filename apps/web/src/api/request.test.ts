import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, request, setUnauthorizedHandler } from './request';

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockReset();
  setUnauthorizedHandler(() => {});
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

const PENDING = Symbol('pending');
const settleState = (promise: Promise<unknown>) =>
  Promise.race([
    promise.then(
      () => 'settled',
      () => 'settled',
    ),
    new Promise((resolve) => setTimeout(() => resolve(PENDING), 50)),
  ]);

describe('request 401 handling', () => {
  it('calls the unauthorized handler on a 401 from /products and never settles', async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    fetchMock.mockResolvedValue(Response.json({ message: 'Потрібен вхід' }, { status: 401 }));

    const result = await settleState(request('/products'));

    expect(handler).toHaveBeenCalledTimes(1);
    expect(result).toBe(PENDING);
  });

  it.each(['/auth/login', '/auth/me', '/auth/logout'])(
    'throws the server message on a 401 from %s without calling the handler',
    async (path) => {
      const handler = vi.fn();
      setUnauthorizedHandler(handler);
      fetchMock.mockResolvedValue(Response.json({ message: 'Невірний логін або пароль' }, { status: 401 }));

      await expect(request(path, { method: 'POST' })).rejects.toThrow('Невірний логін або пароль');
      expect(handler).not.toHaveBeenCalled();
    },
  );

  it('does not call the handler on other errors such as 403', async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    fetchMock.mockResolvedValue(Response.json({ message: 'Недостатньо прав' }, { status: 403 }));

    await expect(request('/users')).rejects.toThrow('Недостатньо прав');
    expect(handler).not.toHaveBeenCalled();
  });
});

describe('request: ApiError', () => {
  it('AC-10: throws an ApiError with the status and the server message', async () => {
    fetchMock.mockResolvedValue(Response.json({ message: 'Not enough stock' }, { status: 409 }));

    const error = (await request('/sales').catch((e) => e)) as ApiError;

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toBeInstanceOf(Error);
    expect(error.status).toBe(409);
    expect(error.message).toBe('Not enough stock');
  });

  it('AC-10: keeps the HTTP <status> text when the body has no message', async () => {
    fetchMock.mockResolvedValue(new Response('oops', { status: 502 }));

    const error = (await request('/sales').catch((e) => e)) as ApiError;

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(502);
    expect(error.message).toBe('HTTP 502');
  });

  it('AC-10: throws an ApiError with status 0 and the original message when fetch rejects', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    const error = (await request('/sales').catch((e) => e)) as ApiError;

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(0);
    expect(error.message).toBe('Failed to fetch');
  });
});

