import 'reflect-metadata';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { CsrfGuard } from '../auth/csrf.guard.js';
import { IS_PUBLIC_KEY } from '../auth/auth.decorators.js';
import type { ErrorTrackingConfig } from './error-tracking-config.js';
import {
  ENVELOPE_CLOCK,
  ENVELOPE_CONFIG,
  ENVELOPE_FETCH,
  EnvelopeController,
  envelopeTextParser,
} from './envelope.controller.js';

// Assumed wiring (see notes): the controller gets config, fetch and clock through these three tokens;
// envelopeTextParser is the express text parser main.ts mounts on /api/errors/envelope only.

const BROWSER_DSN = 'https://crm@errors.invalid/1';
const MAX_BYTES = 200 * 1024;

const enabledConfig: ErrorTrackingConfig = {
  enabled: true,
  key: 'realkey',
  projectId: '7',
  internalDsn: 'http://realkey@glitchtip:8000/7',
  envelopeUrl: 'http://glitchtip:8000/api/7/envelope/',
};
const disabledConfig: ErrorTrackingConfig = {
  enabled: false,
  key: '',
  projectId: '',
  internalDsn: '',
  envelopeUrl: '',
};

const envelope = (message: string, dsn: string = BROWSER_DSN): string =>
  [JSON.stringify({ dsn }), JSON.stringify({ type: 'event' }), JSON.stringify({ message, request: { url: 'u' } })].join(
    '\n',
  ) + '\n';

const envelopeOfSize = (bytes: number): string => {
  const base = envelope('');
  const padding = 'a'.repeat(bytes - Buffer.byteLength(base));
  const text = envelope(padding);
  expect(Buffer.byteLength(text)).toBe(bytes);
  return text;
};

describe('EnvelopeController (HTTP)', () => {
  let app: INestApplication;
  let url: string;
  let fetchMock: ReturnType<typeof vi.fn>;
  let nowMs: number;

  const start = async (config: ErrorTrackingConfig) => {
    const moduleRef = await Test.createTestingModule({
      controllers: [EnvelopeController],
      providers: [
        { provide: ENVELOPE_CONFIG, useValue: config },
        { provide: ENVELOPE_FETCH, useValue: fetchMock },
        { provide: ENVELOPE_CLOCK, useValue: () => nowMs },
        { provide: APP_GUARD, useFactory: () => new CsrfGuard(new Reflector()) },
      ],
    }).compile();
    app = moduleRef.createNestApplication({ bodyParser: false, logger: false });
    app.setGlobalPrefix('api');
    app.use('/api/errors/envelope', envelopeTextParser);
    await app.listen(0);
    url = `${await app.getUrl()}/api/errors/envelope`.replace('[::1]', 'localhost');
  };

  const post = (
    body: string,
    headers: Record<string, string> = { 'X-Requested-With': 'crm', 'Content-Type': 'text/plain' },
  ) => fetch(url, { method: 'POST', headers, body });

  beforeEach(() => {
    nowMs = Date.UTC(2026, 0, 1, 12, 0, 10);
    fetchMock = vi.fn(() => Promise.resolve(new Response('{}', { status: 200 })));
  });

  afterEach(async () => {
    await app.close();
  });

  it('AC-12: answers 204 and forwards the cleaned event to GlitchTip with the real dsn and X-Sentry-Auth', async () => {
    await start(enabledConfig);

    const response = await post(envelope('boom 0671234567'));

    expect(response.status).toBe(204);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [target, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(target).toBe(enabledConfig.envelopeUrl);
    expect(init.method).toBe('POST');
    expect(JSON.stringify(init.headers)).toContain('sentry_key=realkey');
    expect(Object.keys(init.headers as Record<string, string>).map((name) => name.toLowerCase())).toContain(
      'x-sentry-auth',
    );
    const body = init.body as string;
    expect(body).toContain(enabledConfig.internalDsn);
    expect(body).not.toContain('errors.invalid');
    expect(body).toContain('boom [прибрано]');
    expect(body).not.toContain('0671234567');
    expect(body).not.toContain('"request"');
  });

  it('AC-12: also accepts the application/x-sentry-envelope content type', async () => {
    await start(enabledConfig);

    const response = await post(envelope('boom'), {
      'X-Requested-With': 'crm',
      'Content-Type': 'application/x-sentry-envelope',
    });

    expect(response.status).toBe(204);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('AC-15a: answers 204 without waiting for GlitchTip (fetch never resolves)', async () => {
    fetchMock = vi.fn(() => new Promise<Response>(() => {}));
    await start(enabledConfig);

    const response = await post(envelope('boom'));

    expect(response.status).toBe(204);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('AC-15a: answers 204 when the forward rejects', async () => {
    fetchMock = vi.fn(() => Promise.reject(new Error('ECONNREFUSED')));
    await start(enabledConfig);

    const response = await post(envelope('boom'));

    expect(response.status).toBe(204);
  });

  it('AC-15a: answers 204 when fetch throws synchronously', async () => {
    fetchMock = vi.fn(() => {
      throw new Error('boom');
    });
    await start(enabledConfig);

    const response = await post(envelope('boom'));

    expect(response.status).toBe(204);
  });

  it('AC-24: tracking off answers 204 and does not call fetch', async () => {
    await start(disabledConfig);

    const response = await post(envelope('boom'));

    expect(response.status).toBe(204);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('AC-13: accepts a body of exactly 200 KB', async () => {
    await start(enabledConfig);

    const response = await post(envelopeOfSize(MAX_BYTES));

    expect(response.status).toBe(204);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('AC-13: answers 413 for a body of 200 KB + 1 byte and forwards nothing', async () => {
    await start(enabledConfig);

    const response = await post(envelopeOfSize(MAX_BYTES + 1));

    expect(response.status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('AC-13: answers 413 for an oversized body also when tracking is off', async () => {
    await start(disabledConfig);

    const response = await post(envelopeOfSize(MAX_BYTES + 1));

    expect(response.status).toBe(413);
  });

  it('AC-13: 413 comes before 400 (oversized garbage is 413)', async () => {
    await start(enabledConfig);

    const response = await post('x'.repeat(MAX_BYTES + 1));

    expect(response.status).toBe(413);
  });

  it('AC-15: answers 400 for a body that is not an envelope and forwards nothing', async () => {
    await start(enabledConfig);

    const response = await post('just text');

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await response.json()).toEqual({
      statusCode: 400,
      error: 'Bad Request',
      code: 'ENVELOPE_INVALID',
      message: 'Invalid format',
    });
  });

  it('AC-15: answers 400 for an envelope addressed to another host or project', async () => {
    await start(enabledConfig);

    const otherHost = await post(envelope('x', 'https://crm@evil.example/1'));
    const otherProject = await post(envelope('x', 'https://crm@errors.invalid/2'));

    expect(otherHost.status).toBe(400);
    expect(otherProject.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('AC-15: 400 is answered also when tracking is off', async () => {
    await start(disabledConfig);

    const response = await post('just text');

    expect(response.status).toBe(400);
  });

  it('AC-14: the 61st event in a minute gets 429 and is not forwarded', async () => {
    await start(enabledConfig);
    for (let i = 0; i < 60; i += 1) {
      expect((await post(envelope(`e${i}`))).status).toBe(204);
    }

    const response = await post(envelope('too many'));

    expect(response.status).toBe(429);
    expect(fetchMock).toHaveBeenCalledTimes(60);
    expect(await response.json()).toMatchObject({
      statusCode: 429,
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many requests',
    });
  });

  it('AC-14: a new calendar minute accepts events again', async () => {
    await start(enabledConfig);
    for (let i = 0; i < 61; i += 1) {
      await post(envelope(`e${i}`));
    }

    nowMs = Date.UTC(2026, 0, 1, 12, 1, 0);
    const response = await post(envelope('again'));

    expect(response.status).toBe(204);
    expect(fetchMock).toHaveBeenCalledTimes(61);
  });

  it('AC-14: rejected requests (400, 413) and 429 do not spend the limit', async () => {
    await start(enabledConfig);
    for (let i = 0; i < 5; i += 1) {
      await post('garbage');
      await post(envelopeOfSize(MAX_BYTES + 1));
    }

    for (let i = 0; i < 60; i += 1) {
      expect((await post(envelope(`e${i}`))).status).toBe(204);
    }
    expect((await post(envelope('x'))).status).toBe(429);
  });

  it('AC-14: 429 comes after 400 (a bad envelope over the limit is 400)', async () => {
    await start(enabledConfig);
    for (let i = 0; i < 60; i += 1) {
      await post(envelope(`e${i}`));
    }

    const response = await post('garbage');

    expect(response.status).toBe(400);
  });

  it('AC-14: the limit also counts accepted events while tracking is off', async () => {
    await start(disabledConfig);
    for (let i = 0; i < 60; i += 1) {
      await post(envelope(`e${i}`));
    }

    const response = await post(envelope('x'));

    expect(response.status).toBe(429);
  });

  it('CSRF is required as usual: 403 without X-Requested-With', async () => {
    await start(enabledConfig);

    const response = await post(envelope('boom'), { 'Content-Type': 'text/plain' });

    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('the handler is marked @Public()', () => {
    const reflector = new Reflector();

    expect(reflector.get(IS_PUBLIC_KEY, EnvelopeController.prototype.receive)).toBe(true);
  });
});
