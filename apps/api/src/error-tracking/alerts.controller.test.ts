import 'reflect-metadata';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { CsrfGuard } from '../auth/csrf.guard.js';
import { IS_PUBLIC_KEY, SKIP_CSRF_KEY } from '../auth/auth.decorators.js';
import { ErrorReporter } from './error-reporter.js';
import { asReporter, createFakeReporter, type FakeReporter } from '../test/fake-reporter.js';
import type { AlertsConfig } from './alerts-config.js';
import { ALERTS_CONFIG, ALERTS_FETCH, ALERTS_LOG, AlertsController } from './alerts.controller.js';

// Assumed wiring: config, fetch and a log function are injected through the three tokens;
// ErrorReporter is provided by class token (the controller must never call it).
// Assumed method name: AlertsController.prototype.receive.

const SECRET = 'S3cret_' + 'x'.repeat(30);
const TOKEN = '123456789:' + 'Ab_-'.repeat(8) + 'xyz';
const withTelegram: AlertsConfig = { secret: SECRET, telegram: { token: TOKEN, chatId: '-1001234567890' } };
const withoutTelegram: AlertsConfig = { secret: SECRET };
const noSecret: AlertsConfig = { secret: '', telegram: { token: TOKEN, chatId: '-1001234567890' } };

const webhook = {
  text: 'GlitchTip Alert',
  attachments: [
    {
      title: 'TypeError: x is undefined',
      title_link: 'https://gt.example/issues/5',
      text: 'at foo',
      color: '#e52b50',
      fields: [],
    },
  ],
};

describe('AlertsController (HTTP)', () => {
  let app: INestApplication;
  let base: string;
  let fetchMock: ReturnType<typeof vi.fn>;
  let log: ReturnType<typeof vi.fn>;
  let reporter: FakeReporter;

  const start = async (config: AlertsConfig) => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AlertsController],
      providers: [
        { provide: ALERTS_CONFIG, useValue: config },
        { provide: ALERTS_FETCH, useValue: fetchMock },
        { provide: ALERTS_LOG, useValue: log },
        { provide: ErrorReporter, useValue: asReporter(reporter) },
        { provide: APP_GUARD, useFactory: () => new CsrfGuard(new Reflector()) },
      ],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.setGlobalPrefix('api');
    await app.listen(0);
    base = `${await app.getUrl()}/api/errors/alerts`.replace('[::1]', 'localhost');
  };

  const post = (
    secret: string,
    body: unknown = webhook,
    headers: Record<string, string> = { 'Content-Type': 'application/json' },
  ) => fetch(`${base}/${secret}`, { method: 'POST', headers, body: JSON.stringify(body) });

  const logged = () => log.mock.calls.map((call) => String(call[0])).join('\n');

  beforeEach(() => {
    fetchMock = vi.fn(() => Promise.resolve(new Response('{"ok":true}', { status: 200 })));
    log = vi.fn();
    reporter = createFakeReporter();
  });

  afterEach(async () => {
    await app.close();
  });

  it('AC-20: the right secret answers 200 and sends one Telegram message with the title and the link', async () => {
    await start(withTelegram);

    const response = await post(SECRET);

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`https://api.telegram.org/bot${TOKEN}/sendMessage`);
    const body = JSON.parse(init.body as string) as Record<string, unknown>;
    expect(String(body.chat_id)).toBe('-1001234567890');
    expect(body.text).toBe('Нова помилка в CRM\nTypeError: x is undefined\nat foo\nhttps://gt.example/issues/5');
    expect(body.disable_web_page_preview).toBe(true);
    expect(body).not.toHaveProperty('parse_mode');
  });

  it('AC-20: works without X-Requested-With (GlitchTip cannot add headers)', async () => {
    await start(withTelegram);

    const response = await post(SECRET, webhook, { 'Content-Type': 'application/json' });

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('AC-20: several problems go into one message', async () => {
    await start(withTelegram);
    const attachments = [1, 2, 3].map((n) => ({ title: `T${n}`, title_link: `L${n}`, text: `X${n}` }));

    const response = await post(SECRET, { text: 'GlitchTip Alert (3 issues)', attachments });

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const text = (JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string) as { text: string })
      .text;
    expect(text).toContain('T1');
    expect(text).toContain('T3');
  });

  it('AC-20: the GlitchTip test notification (empty link) is delivered', async () => {
    await start(withTelegram);

    const response = await post(SECRET, {
      text: 'GlitchTip Alert',
      attachments: [
        { title: 'GlitchTip Test Notification', title_link: '', text: 'Test notification for project crm' },
      ],
    });

    expect(response.status).toBe(200);
    const text = (JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string) as { text: string })
      .text;
    expect(text).toBe('Нова помилка в CRM\nGlitchTip Test Notification\nTest notification for project crm');
  });

  it('AC-21: a wrong secret answers 404 and sends nothing to Telegram', async () => {
    await start(withTelegram);

    const response = await post('wrong-' + SECRET);

    expect(response.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('AC-1: a wrong secret logs exactly one line "Alert rejected: wrong secret" without the given or the configured secret', async () => {
    await start(withTelegram);
    const given = 'wrong-given-secret-value';

    const response = await post(given);

    expect(response.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith('Alert rejected: wrong secret');
    expect(logged()).not.toContain(given);
    expect(logged()).not.toContain(SECRET);
  });

  it('AC-21: a secret of another length answers 404 (no exception from the constant-time compare)', async () => {
    await start(withTelegram);

    const shorter = await post(SECRET.slice(0, -1));
    const longer = await post(SECRET + 'x');
    const single = await post('a');

    expect([shorter.status, longer.status, single.status]).toEqual([404, 404, 404]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('AC-21: a secret with the same length in characters but other bytes answers 404', async () => {
    await start(withTelegram);

    const response = await post(encodeURIComponent('ї'.repeat(SECRET.length)));

    expect(response.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('AC-21: a wrong secret answers 404 even without X-Requested-With and with a nonsense body', async () => {
    await start(withTelegram);

    const response = await post('nope', { garbage: true });

    expect(response.status).toBe(404);
  });

  it('AC-21: the bare path without a secret answers 404', async () => {
    await start(withTelegram);

    const response = await fetch(base, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });

    expect(response.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('AC-21: with no ERROR_ALERT_SECRET configured every value answers 404, including an empty-looking one', async () => {
    await start(noSecret);

    const statuses = [await post(SECRET), await post('undefined'), await post('%20'), await post('null')].map(
      (r) => r.status,
    );

    expect(statuses).toEqual([404, 404, 404, 404]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('AC-3: an empty configured secret answers 404, sends nothing and logs exactly one "not set" line without the given path value', async () => {
    await start(noSecret);
    const given = 'some-given-path-value';

    const response = await post(given);

    expect(response.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith('Alert rejected: ERROR_ALERT_SECRET is not set');
    expect(logged()).not.toContain(given);
    expect(logged()).not.toContain('wrong secret');
  });

  it('AC-23: Telegram not configured answers 200, sends nothing and logs «Telegram alerts are off»', async () => {
    await start(withoutTelegram);

    const response = await post(SECRET);

    expect(response.status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith('Telegram alerts are off');
    expect(reporter.report).not.toHaveBeenCalled();
    expect(reporter.warn).not.toHaveBeenCalled();
  });

  it('AC-22: Telegram unreachable answers 200, logs a line without the token and does not report', async () => {
    fetchMock = vi.fn(() => Promise.reject(new Error(`ENOTFOUND api.telegram.org/bot${TOKEN}`)));
    await start(withTelegram);

    const response = await post(SECRET);

    expect(response.status).toBe(200);
    expect(log).toHaveBeenCalled();
    expect(logged()).not.toContain(TOKEN);
    expect(reporter.report).not.toHaveBeenCalled();
    expect(reporter.warn).not.toHaveBeenCalled();
  });

  it('AC-22: a wrong bot token (401) answers 200, logs without the token and does not report', async () => {
    fetchMock = vi.fn(() => Promise.resolve(new Response('{"ok":false}', { status: 401 })));
    await start(withTelegram);

    const response = await post(SECRET);

    expect(response.status).toBe(200);
    expect(log).toHaveBeenCalled();
    expect(logged()).not.toContain(TOKEN);
    expect(reporter.report).not.toHaveBeenCalled();
    expect(reporter.warn).not.toHaveBeenCalled();
  });

  it('AC-22: fetch throwing synchronously still answers 200 without a reporter call', async () => {
    fetchMock = vi.fn(() => {
      throw new Error(`sync ${TOKEN}`);
    });
    await start(withTelegram);

    const response = await post(SECRET);

    expect(response.status).toBe(200);
    expect(logged()).not.toContain(TOKEN);
    expect(reporter.report).not.toHaveBeenCalled();
  });

  it('answers 200 for a body that is not a webhook once the secret is right', async () => {
    await start(withTelegram);

    const response = await post(SECRET, { unexpected: true });

    expect(response.status).toBe(200);
  });

  it('is @Public() and @SkipCsrf()', async () => {
    await start(withTelegram);
    const reflector = new Reflector();

    expect(reflector.get(IS_PUBLIC_KEY, AlertsController.prototype.receive)).toBe(true);
    expect(reflector.get(SKIP_CSRF_KEY, AlertsController.prototype.receive)).toBe(true);
  });
});
