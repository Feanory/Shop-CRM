import { describe, it, expect, vi } from 'vitest';
import { createGeminiClient } from './gemini-client.js';
import type { GeminiConfig } from './gemini-config.js';
import type { ApiErrorCode } from '@crm/shared';
import { API_ERRORS } from '../common/api-errors.js';
import { GeminiError } from './gemini-errors.js';

// The error carries the catalog code and its English text (T-10).
const coded = (code: ApiErrorCode) => ({ code, message: API_ERRORS[code].message({}) });

// Assumed API:
//   createGeminiClient({ config: { apiKey, model, keyStatus }, fetch, logger: { error, warn } })
//     => { createInteraction({ input, tools, systemInstruction, signal }): Promise<{ steps: unknown[] }> }
//   Failures reject with GeminiError whose `code` is an ApiErrorCode and whose message is its English catalog text.
const URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const KEY = 'SECRET-KEY-123';
const okConfig: GeminiConfig = { apiKey: KEY, model: 'gemini-3.8-flash', keyStatus: 'ok' };

const tools = [
  { type: 'function', name: 'order_list', description: 'd', parameters: { type: 'object', properties: {} } },
];
const input = [{ type: 'user_input', content: [{ type: 'text', text: 'SECRET-QUESTION' }] }];

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const setup = (fetchImpl: ReturnType<typeof vi.fn>, config = okConfig) => {
  const logger = { error: vi.fn(), warn: vi.fn() };
  const client = createGeminiClient({ config, fetch: fetchImpl as unknown as typeof fetch, logger });
  const call = (signal: AbortSignal = new AbortController().signal) =>
    client.createInteraction({ model: config.model, input, tools, systemInstruction: 'SYSTEM', signal });
  return { client, logger, call };
};

const loggedText = (logger: { error: ReturnType<typeof vi.fn>; warn: ReturnType<typeof vi.fn> }) =>
  JSON.stringify([...logger.error.mock.calls, ...logger.warn.mock.calls]);

describe('createGeminiClient request shape', () => {
  it('posts once to the interactions endpoint with the key header and JSON body', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { steps: [] }));
    const { call } = setup(fetchMock);
    await call();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(URL);
    expect(init.method).toBe('POST');
    expect(init.headers['x-goog-api-key']).toBe(KEY);
    expect(init.headers['content-type'] ?? init.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(init.body)).toEqual({
      model: 'gemini-3.8-flash',
      store: false,
      system_instruction: 'SYSTEM',
      tools,
      input,
      generation_config: { thinking_level: 'low' },
    });
  });

  it('passes the given AbortSignal to fetch', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { steps: [] }));
    const controller = new AbortController();
    const { call } = setup(fetchMock);
    await call(controller.signal);
    expect(fetchMock.mock.calls[0][1].signal).toBe(controller.signal);
  });

  it('returns the steps of the response unchanged', async () => {
    const steps = [
      { type: 'thought', signature: 'sig' },
      { type: 'function_call', id: 'c1', name: 'order_list', arguments: { days: 7 } },
    ];
    const { call } = setup(vi.fn().mockResolvedValue(jsonResponse(200, { steps })));
    await expect(call()).resolves.toEqual({ steps });
  });

  it('uses the configured model when the call passes it', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { steps: [] }));
    const { call } = setup(fetchMock, { ...okConfig, model: 'gemini-4.0-pro' });
    await call();
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).model).toBe('gemini-4.0-pro');
  });

  it('AC-35: sends the model given in the call, not the configured one', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { steps: [] }));
    const { client } = setup(fetchMock);
    await client.createInteraction({
      model: 'gemini-3.5-flash-lite',
      input,
      tools,
      systemInstruction: 'SYSTEM',
      signal: new AbortController().signal,
    });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).model).toBe('gemini-3.5-flash-lite');
  });

  it('omits tools when none are given (explain mode)', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { steps: [] }));
    const { client } = setup(fetchMock);
    await client.createInteraction({
      model: okConfig.model,
      input,
      tools: [],
      systemInstruction: 'S',
      signal: new AbortController().signal,
    });
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.tools === undefined || body.tools.length === 0).toBe(true);
  });
});

describe('createGeminiClient errors', () => {
  it('AC-23: an empty key rejects without calling fetch', async () => {
    const fetchMock = vi.fn();
    const { call } = setup(fetchMock, { apiKey: '', model: 'gemini-3.8-flash', keyStatus: 'missing' });
    await expect(call()).rejects.toThrow(GeminiError);
    await expect(call()).rejects.toMatchObject(coded('AI_NOT_CONFIGURED'));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('AC-24: a malformed key rejects with the key message without calling fetch', async () => {
    const fetchMock = vi.fn();
    const { call } = setup(fetchMock, { apiKey: 'a b', model: 'gemini-3.8-flash', keyStatus: 'malformed' });
    await expect(call()).rejects.toMatchObject(coded('AI_KEY_REJECTED'));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([401, 403])('AC-24: HTTP %i rejects with the key message', async (status) => {
    const { call } = setup(vi.fn().mockResolvedValue(jsonResponse(status, { error: { message: 'no' } })));
    await expect(call()).rejects.toBeInstanceOf(GeminiError);
    await expect(call()).rejects.toMatchObject(coded('AI_KEY_REJECTED'));
  });

  it('AC-24: the live wrong-key body (an array) with 400 rejects with the key message', async () => {
    const body = [{ error: { code: 400, status: 'INVALID_ARGUMENT', details: [{ reason: 'API_KEY_INVALID' }] } }];
    const { call } = setup(vi.fn().mockResolvedValue(jsonResponse(400, body)));
    await expect(call()).rejects.toMatchObject(coded('AI_KEY_REJECTED'));
  });

  it('AC-25: HTTP 429 rejects with the rate-limit message', async () => {
    const { call } = setup(vi.fn().mockResolvedValue(jsonResponse(429, { error: {} })));
    await expect(call()).rejects.toMatchObject(coded('AI_RATE_LIMITED'));
  });

  it.each([500, 503])('AC-26: HTTP %i rejects with the unavailable message', async (status) => {
    const { call } = setup(vi.fn().mockResolvedValue(jsonResponse(status, { error: {} })));
    await expect(call()).rejects.toMatchObject(coded('AI_UNAVAILABLE'));
  });

  it('AC-26: a network failure rejects with the unavailable message', async () => {
    const { call } = setup(vi.fn().mockRejectedValue(new TypeError('fetch failed')));
    await expect(call()).rejects.toBeInstanceOf(GeminiError);
    await expect(call()).rejects.toMatchObject(coded('AI_UNAVAILABLE'));
  });

  it('AC-26: an aborted signal (timeout) rejects with the unavailable message', async () => {
    const fetchMock = vi.fn(
      (_url: string, init: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          init.signal.addEventListener('abort', () => reject(init.signal.reason));
        }),
    );
    const controller = new AbortController();
    const { call } = setup(fetchMock);
    const pending = call(controller.signal);
    controller.abort(new DOMException('The operation was aborted due to timeout', 'TimeoutError'));
    await expect(pending).rejects.toMatchObject(coded('AI_UNAVAILABLE'));
  });

  it('AC-31: another 4xx rejects with the rejected-request message', async () => {
    const { call } = setup(vi.fn().mockResolvedValue(jsonResponse(404, { error: { message: 'model not found' } })));
    await expect(call()).rejects.toMatchObject(coded('AI_REQUEST_REJECTED'));
  });

  it('AC-31: a non-JSON error body still maps by status', async () => {
    const { call } = setup(vi.fn().mockResolvedValue(new Response('<html>nope</html>', { status: 404 })));
    await expect(call()).rejects.toMatchObject(coded('AI_REQUEST_REJECTED'));
  });

  it('never retries: one fetch call even after a 503', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(503, { error: {} }));
    const { call } = setup(fetchMock);
    await expect(call()).rejects.toBeInstanceOf(GeminiError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('createGeminiClient logging', () => {
  it('logs only the HTTP status and error code, never key, question, system text or body', async () => {
    const body = [{ error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'SECRET-BODY-TEXT', details: [] } }];
    const { call, logger } = setup(vi.fn().mockResolvedValue(jsonResponse(429, body)));
    await expect(call()).rejects.toBeInstanceOf(GeminiError);

    const logged = loggedText(logger);
    expect(logged).toContain('429');
    expect(logged).not.toContain(KEY);
    expect(logged).not.toContain('SECRET-QUESTION');
    expect(logged).not.toContain('SYSTEM');
    expect(logged).not.toContain('SECRET-BODY-TEXT');
  });

  it('does not log the key when the network fails', async () => {
    const { call, logger } = setup(vi.fn().mockRejectedValue(new TypeError(`fetch failed for ${KEY}`)));
    await expect(call()).rejects.toBeInstanceOf(GeminiError);
    expect(loggedText(logger)).not.toContain(KEY);
  });

  it('does not log the answer on success', async () => {
    const steps = [{ type: 'model_output', content: [{ type: 'text', text: 'SECRET-ANSWER' }] }];
    const { call, logger } = setup(vi.fn().mockResolvedValue(jsonResponse(200, { steps })));
    await call();
    expect(loggedText(logger)).not.toContain('SECRET-ANSWER');
    expect(loggedText(logger)).not.toContain(KEY);
  });
});

describe('createGeminiClient models and fallbackMayHelp', () => {
  // Assumed: client.models lists the models to try in order; GeminiError.fallbackMayHelp is a boolean.
  it('AC-35: models are the configured model first, then gemini-3.5-flash-lite', () => {
    const { client } = setup(vi.fn(), okConfig);
    expect(client.models).toEqual(['gemini-3.8-flash', 'gemini-3.5-flash-lite']);
  });

  it('AC-35: a custom primary model still gets the fallback after it', () => {
    const { client } = setup(vi.fn(), { ...okConfig, model: 'gemini-4.0-pro' });
    expect(client.models).toEqual(['gemini-4.0-pro', 'gemini-3.5-flash-lite']);
  });

  it('AC-35: when GEMINI_MODEL is already the fallback there is one model', () => {
    const { client } = setup(vi.fn(), { ...okConfig, model: 'gemini-3.5-flash-lite' });
    expect(client.models).toEqual(['gemini-3.5-flash-lite']);
  });

  it.each([429, 500, 503])('AC-35: HTTP %i says another model may help', async (status) => {
    const { call } = setup(vi.fn().mockResolvedValue(jsonResponse(status, { error: {} })));
    await expect(call()).rejects.toMatchObject({ fallbackMayHelp: true });
  });

  it.each([400, 401, 403, 404])('AC-35: HTTP %i says another model will not help', async (status) => {
    const { call } = setup(vi.fn().mockResolvedValue(jsonResponse(status, { error: {} })));
    const error = await call().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GeminiError);
    expect((error as GeminiError).fallbackMayHelp).toBe(false);
  });

  it('AC-35: a network failure says another model will not help', async () => {
    const { call } = setup(vi.fn().mockRejectedValue(new TypeError('fetch failed')));
    const error = await call().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GeminiError);
    expect((error as GeminiError).fallbackMayHelp).toBe(false);
  });

  it('AC-35: a timeout says another model will not help', async () => {
    const fetchMock = vi.fn(
      (_url: string, init: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          init.signal.addEventListener('abort', () => reject(init.signal.reason));
        }),
    );
    const controller = new AbortController();
    const { call } = setup(fetchMock);
    const pending = call(controller.signal).catch((e: unknown) => e);
    controller.abort(new DOMException('timeout', 'TimeoutError'));
    expect(((await pending) as GeminiError).fallbackMayHelp).toBe(false);
  });

  it('AC-35: missing and malformed keys say another model will not help', async () => {
    const missing = setup(vi.fn(), { apiKey: '', model: 'gemini-3.8-flash', keyStatus: 'missing' });
    const error = await missing.call().catch((e: unknown) => e);
    expect((error as GeminiError).fallbackMayHelp).toBe(false);
  });
});

const kindOf = async (promise: Promise<unknown>) => {
  const error = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(GeminiError);
  return (error as GeminiError).kind;
};

describe('createGeminiClient GeminiError.kind', () => {
  it('AC-30: an empty key is notConfigured, message unchanged', async () => {
    const { call } = setup(vi.fn(), { apiKey: '', model: 'gemini-3.8-flash', keyStatus: 'missing' });
    expect(await kindOf(call())).toBe('notConfigured');
    await expect(call()).rejects.toMatchObject(coded('AI_NOT_CONFIGURED'));
  });

  it('AC-30: a key with spaces is keyRejected, message unchanged, no fetch', async () => {
    const fetchMock = vi.fn();
    const { call } = setup(fetchMock, { apiKey: 'a b', model: 'gemini-3.8-flash', keyStatus: 'malformed' });
    expect(await kindOf(call())).toBe('keyRejected');
    await expect(call()).rejects.toMatchObject(coded('AI_KEY_REJECTED'));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([401, 403])('AC-30: HTTP %i is keyRejected', async (status) => {
    const { call } = setup(vi.fn().mockResolvedValue(jsonResponse(status, { error: {} })));
    expect(await kindOf(call())).toBe('keyRejected');
  });

  it('AC-30: 400 with API_KEY_INVALID is keyRejected', async () => {
    const body = [{ error: { code: 400, status: 'INVALID_ARGUMENT', details: [{ reason: 'API_KEY_INVALID' }] } }];
    const { call } = setup(vi.fn().mockResolvedValue(jsonResponse(400, body)));
    expect(await kindOf(call())).toBe('keyRejected');
  });

  it.each([429, 500, 502, 503, 504])('AC-31: HTTP %i is overloaded', async (status) => {
    const { call } = setup(vi.fn().mockResolvedValue(jsonResponse(status, { error: {} })));
    expect(await kindOf(call())).toBe('overloaded');
  });

  it('AC-31: a network failure is overloaded', async () => {
    const { call } = setup(vi.fn().mockRejectedValue(new TypeError('fetch failed')));
    expect(await kindOf(call())).toBe('overloaded');
  });

  it('AC-31: a timeout (aborted signal) is overloaded', async () => {
    const fetchMock = vi.fn(
      (_url: string, init: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          init.signal.addEventListener('abort', () => reject(init.signal.reason));
        }),
    );
    const controller = new AbortController();
    const { call } = setup(fetchMock);
    const pending = call(controller.signal);
    controller.abort(new DOMException('timeout', 'TimeoutError'));
    expect(await kindOf(pending)).toBe('overloaded');
  });

  it('AC-31: a 200 response whose body is not JSON is badResponse, message unchanged', async () => {
    const { call } = setup(vi.fn().mockResolvedValue(new Response('<html>oops</html>', { status: 200 })));
    expect(await kindOf(call())).toBe('badResponse');
    await expect(call()).rejects.toMatchObject(coded('AI_UNAVAILABLE'));
  });

  it.each([400, 404, 409, 413, 422])('AC-31: HTTP %i without a key reason is rejected', async (status) => {
    const { call } = setup(vi.fn().mockResolvedValue(jsonResponse(status, { error: {} })));
    expect(await kindOf(call())).toBe('rejected');
  });

  it('AC-31: a 404 with a non-JSON body is rejected', async () => {
    const { call } = setup(vi.fn().mockResolvedValue(new Response('<html>nope</html>', { status: 404 })));
    expect(await kindOf(call())).toBe('rejected');
  });

  it('keeps fallbackMayHelp unchanged next to kind (429 true, 401 false)', async () => {
    const overloaded = setup(vi.fn().mockResolvedValue(jsonResponse(429, { error: {} })));
    await expect(overloaded.call()).rejects.toMatchObject({ kind: 'overloaded', fallbackMayHelp: true });
    const rejectedKey = setup(vi.fn().mockResolvedValue(jsonResponse(401, { error: {} })));
    await expect(rejectedKey.call()).rejects.toMatchObject({ kind: 'keyRejected', fallbackMayHelp: false });
  });
});

describe('createGeminiClient responseFormat', () => {
  const responseFormat = {
    type: 'text',
    mime_type: 'application/json',
    schema: { type: 'object', properties: { header: { type: 'object' } } },
  };

  it('AC-31: sends response_format in the body when responseFormat is passed', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { steps: [] }));
    const { client } = setup(fetchMock);
    await client.createInteraction({
      model: okConfig.model,
      input,
      tools: [],
      systemInstruction: 'S',
      responseFormat,
      signal: new AbortController().signal,
    });
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.response_format).toEqual(responseFormat);
    expect(body.store).toBe(false);
    expect(body.generation_config).toEqual({ thinking_level: 'low' });
  });

  it('AC-31: has no response_format key when responseFormat is not passed', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { steps: [] }));
    const { call } = setup(fetchMock);
    await call();
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).not.toHaveProperty('response_format');
  });
});
