import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiErrorFromInfo, request, setUnauthorizedHandler } from './request';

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

const htmlResponse = (status: number) =>
  new Response('<html><body>Bad Gateway</body></html>', { status, headers: { 'Content-Type': 'text/html' } });

describe('request: error codes', () => {
  it('AC-13: keeps code, status and the English message of a coded body', async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        { statusCode: 400, error: 'Bad Request', code: 'SUPPLIER_REQUIRED', message: 'Choose a supplier' },
        { status: 400 },
      ),
    );

    const error = (await request('/receipts/recognize').catch((e) => e)) as ApiError;

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(400);
    expect(error.code).toBe('SUPPLIER_REQUIRED');
    expect(error.message).toBe('Choose a supplier');
    expect(error.params).toBeUndefined();
  });

  it('AC-14: keeps params of a coded body', async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        {
          statusCode: 404,
          error: 'Not Found',
          code: 'SALE_NOT_FOUND',
          params: { id: 999 },
          message: 'Sale #999 not found',
        },
        { status: 404 },
      ),
    );

    const error = (await request('/sales/999/return').catch((e) => e)) as ApiError;

    expect(error.code).toBe('SALE_NOT_FOUND');
    expect(error.params).toEqual({ id: 999 });
    expect(error.message).toBe('Sale #999 not found');
  });

  it('AC-15: keeps the items of a validation error with two coded items', async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        {
          statusCode: 400,
          error: 'Bad Request',
          message: ['Login: 3–32 characters, Latin letters, digits, . _ -', 'Password must be at least 8 characters'],
          errors: [
            { code: 'LOGIN_INVALID', message: 'Login: 3–32 characters, Latin letters, digits, . _ -' },
            { code: 'PASSWORD_TOO_SHORT', message: 'Password must be at least 8 characters' },
          ],
        },
        { status: 400 },
      ),
    );

    const error = (await request('/users').catch((e) => e)) as ApiError;

    expect(error.status).toBe(400);
    expect(error.code).toBeUndefined();
    expect(error.items).toEqual([
      { code: 'LOGIN_INVALID', message: 'Login: 3–32 characters, Latin letters, digits, . _ -' },
      { code: 'PASSWORD_TOO_SHORT', message: 'Password must be at least 8 characters' },
    ]);
  });

  it('AC-15: a validation error with one coded item also exposes the top-level code', async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        {
          statusCode: 400,
          error: 'Bad Request',
          code: 'LOGIN_INVALID',
          message: ['Login: 3–32 characters, Latin letters, digits, . _ -'],
          errors: [{ code: 'LOGIN_INVALID', message: 'Login: 3–32 characters, Latin letters, digits, . _ -' }],
        },
        { status: 400 },
      ),
    );

    const error = (await request('/users').catch((e) => e)) as ApiError;

    expect(error.code).toBe('LOGIN_INVALID');
  });

  it('AC-16: an array message without codes has no code and no items', async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        {
          statusCode: 400,
          error: 'Bad Request',
          message: ['price must not be less than 0', 'sku should not be empty'],
        },
        { status: 400 },
      ),
    );

    const error = (await request('/products').catch((e) => e)) as ApiError;

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(400);
    expect(error.code).toBeUndefined();
    expect(error.items).toBeUndefined();
    expect(error.message).toContain('price must not be less than 0');
    expect(error.message).toContain('sku should not be empty');
  });

  it('AC-17: keeps a code the web does not know, with the English message', async () => {
    fetchMock.mockResolvedValue(
      Response.json({ statusCode: 409, code: 'SOMETHING_NEW', message: 'Something new happened' }, { status: 409 }),
    );

    const error = (await request('/sales').catch((e) => e)) as ApiError;

    expect(error.code).toBe('SOMETHING_NEW');
    expect(error.message).toBe('Something new happened');
  });

  it('AC-18: a rejected fetch gets code NO_CONNECTION with status 0', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    const error = (await request('/sales').catch((e) => e)) as ApiError;

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(0);
    expect(error.code).toBe('NO_CONNECTION');
  });

  it.each([502, 503, 504])(
    'AC-18: a %i with an HTML body gets code NO_CONNECTION and keeps the status',
    async (status) => {
      fetchMock.mockResolvedValue(htmlResponse(status));

      const error = (await request('/sales').catch((e) => e)) as ApiError;

      expect(error).toBeInstanceOf(ApiError);
      expect(error.status).toBe(status);
      expect(error.code).toBe('NO_CONNECTION');
    },
  );

  it('AC-18: a 502 with a JSON coded body keeps its own code', async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        { statusCode: 502, code: 'RECOGNITION_FAILED', message: 'Could not recognise the invoice, please try again' },
        { status: 502 },
      ),
    );

    const error = (await request('/receipts/recognize').catch((e) => e)) as ApiError;

    expect(error.status).toBe(502);
    expect(error.code).toBe('RECOGNITION_FAILED');
  });

  it('AC-18: a 502 with a JSON body without a code is not a lost connection', async () => {
    fetchMock.mockResolvedValue(Response.json({ statusCode: 502, message: 'Bad gateway' }, { status: 502 }));

    const error = (await request('/sales').catch((e) => e)) as ApiError;

    expect(error.code).toBeUndefined();
    expect(error.message).toBe('Bad gateway');
  });

  it('a 500 with a non-JSON body is not a lost connection', async () => {
    fetchMock.mockResolvedValue(new Response('oops', { status: 500 }));

    const error = (await request('/sales').catch((e) => e)) as ApiError;

    expect(error.code).toBeUndefined();
    expect(error.message).toBe('HTTP 500');
  });

  it('an aborted request still throws an ApiError with status 0 and the abort text, not NO_CONNECTION', async () => {
    fetchMock.mockRejectedValue(new DOMException('The operation was aborted.', 'AbortError'));

    const error = (await request('/receipts/recognize').catch((e) => e)) as ApiError;

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(0);
    expect(error.message).toContain('The operation was aborted.');
    expect(error.code).not.toBe('NO_CONNECTION');
  });
});

describe('apiErrorFromInfo', () => {
  it('AC-25: turns an in-band error into an ApiError with its code, params, message and status 200', () => {
    const error = apiErrorFromInfo({
      code: 'STOCKTAKE_NOT_FOUND',
      params: { id: 5 },
      message: 'Stocktake #5 not found',
    });

    expect(error).toBeInstanceOf(ApiError);
    expect(error.code).toBe('STOCKTAKE_NOT_FOUND');
    expect(error.params).toEqual({ id: 5 });
    expect(error.message).toBe('Stocktake #5 not found');
    expect(error.status).toBe(200);
  });

  it('AC-25: an error without params has no params', () => {
    const error = apiErrorFromInfo({ code: 'AI_UNAVAILABLE', message: 'AI is not answering now. Try again' });

    expect(error.code).toBe('AI_UNAVAILABLE');
    expect(error.params).toBeUndefined();
  });
});
