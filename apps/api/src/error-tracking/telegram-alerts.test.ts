import { describe, it, expect, vi } from 'vitest';
import { formatAlertMessage, sendTelegramAlert } from './telegram-alerts.js';

// Assumed signatures:
//   formatAlertMessage(payload: unknown): string
//   sendTelegramAlert(telegram: { token: string; chatId: string }, text: string, fetchFn: typeof fetch, log: (message: string) => void): Promise<void>
// The header «Нова помилка в CRM» is written once; every attachment adds lines <title>, <text>, <title_link>
// (a missing or empty one is skipped), blocks may be separated by blank lines.

const HEADER = 'Нова помилка в CRM';
const lines = (text: string) => text.split('\n').filter((line) => line.trim() !== '');

const attachment = (n: number) => ({
  title: `Title ${n}`,
  title_link: `https://gt.example/issues/${n}`,
  text: `Text ${n}`,
});

describe('formatAlertMessage', () => {
  it('AC-20: one problem gives header, title, text and link, one per line', () => {
    const message = formatAlertMessage({
      text: 'GlitchTip Alert',
      attachments: [
        { title: 'TypeError: x is undefined', title_link: 'https://gt.example/issues/5', text: 'at foo (a.ts:1:1)' },
      ],
    });
    expect(message).toBe(`${HEADER}\nTypeError: x is undefined\nat foo (a.ts:1:1)\nhttps://gt.example/issues/5`);
  });

  it('skips an empty link (the GlitchTip test notification)', () => {
    const message = formatAlertMessage({
      text: 'GlitchTip Alert',
      attachments: [
        { title: 'GlitchTip Test Notification', title_link: '', text: 'Test notification for project crm' },
      ],
    });
    expect(message).toBe(`${HEADER}\nGlitchTip Test Notification\nTest notification for project crm`);
  });

  it('skips a missing text', () => {
    const message = formatAlertMessage({ attachments: [{ title: 'T', title_link: 'https://gt.example/issues/1' }] });
    expect(message).toBe(`${HEADER}\nT\nhttps://gt.example/issues/1`);
  });

  it('skips an empty text', () => {
    const message = formatAlertMessage({
      attachments: [{ title: 'T', title_link: 'https://gt.example/issues/1', text: '' }],
    });
    expect(message).toBe(`${HEADER}\nT\nhttps://gt.example/issues/1`);
  });

  it('ignores color and fields (plain text only)', () => {
    const message = formatAlertMessage({
      attachments: [
        {
          title: 'T',
          title_link: 'L',
          text: 'X',
          color: '#e52b50',
          fields: [{ title: 'Project', value: 'crm', short: true }],
        },
      ],
    });
    expect(lines(message)).toEqual([HEADER, 'T', 'X', 'L']);
  });

  it('writes several problems in order under one header', () => {
    const message = formatAlertMessage({
      text: 'GlitchTip Alert (2 issues)',
      attachments: [attachment(1), attachment(2)],
    });
    expect(lines(message)).toEqual([
      HEADER,
      'Title 1',
      'Text 1',
      'https://gt.example/issues/1',
      'Title 2',
      'Text 2',
      'https://gt.example/issues/2',
    ]);
  });

  it('exactly 5 problems have no «…і ще» line', () => {
    const message = formatAlertMessage({ attachments: [1, 2, 3, 4, 5].map(attachment) });
    expect(message).toContain('Title 5');
    expect(message).not.toContain('…і ще');
  });

  it('shows only the first 5 problems and ends with «…і ще N»', () => {
    const message = formatAlertMessage({ attachments: [1, 2, 3, 4, 5, 6, 7].map(attachment) });
    expect(message).toContain('Title 5');
    expect(message).not.toContain('Title 6');
    expect(message).not.toContain('Title 7');
    const all = lines(message);
    expect(all[all.length - 1]).toBe('…і ще 2');
  });

  it('returns a string and does not throw for a payload that is not a webhook', () => {
    for (const payload of [undefined, null, 'text', 5, {}, { attachments: 'x' }, { attachments: [null, 3] }]) {
      expect(() => formatAlertMessage(payload)).not.toThrow();
      expect(typeof formatAlertMessage(payload)).toBe('string');
    }
  });
});

describe('sendTelegramAlert', () => {
  const TOKEN = '123456789:' + 'Ab_-'.repeat(8) + 'xyz';
  const telegram = { token: TOKEN, chatId: '-1001234567890' };

  it('AC-20: POSTs JSON to the sendMessage URL with chat_id, text and disable_web_page_preview, no parse_mode', async () => {
    const fetchFn = vi.fn(() => Promise.resolve(new Response('{"ok":true}', { status: 200 })));

    await sendTelegramAlert(telegram, 'hello', fetchFn as never, vi.fn());

    expect(fetchFn).toHaveBeenCalledTimes(1);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`https://api.telegram.org/bot${TOKEN}/sendMessage`);
    expect(init.method).toBe('POST');
    const headers = Object.fromEntries(
      Object.entries(init.headers as Record<string, string>).map(([k, v]) => [k.toLowerCase(), v]),
    );
    expect(headers['content-type']).toContain('application/json');
    const body = JSON.parse(init.body as string) as Record<string, unknown>;
    expect(String(body.chat_id)).toBe('-1001234567890');
    expect(body.text).toBe('hello');
    expect(body.disable_web_page_preview).toBe(true);
    expect(body).not.toHaveProperty('parse_mode');
  });

  it('AC-2: on a 200 from Telegram logs exactly one line "Telegram alert delivered", without the token or the message text', async () => {
    const log = vi.fn();
    const text = 'secret-message-text-123';
    await sendTelegramAlert(
      telegram,
      text,
      vi.fn(() => Promise.resolve(new Response('{"ok":true}', { status: 200 }))) as never,
      log,
    );

    expect(log).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith('Telegram alert delivered');
    const line = String(log.mock.calls[0][0]);
    expect(line).not.toContain(TOKEN);
    expect(line).not.toContain('Ab_-Ab_-');
    expect(line).not.toContain(text);
  });

  it('AC-22: resolves and logs one line without the token when fetch rejects', async () => {
    const log = vi.fn();
    const fetchFn = vi.fn(() =>
      Promise.reject(new Error(`getaddrinfo ENOTFOUND api.telegram.org/bot${TOKEN}/sendMessage`)),
    );

    await expect(sendTelegramAlert(telegram, 'hello', fetchFn as never, log)).resolves.toBeUndefined();

    expect(log).toHaveBeenCalledTimes(1);
    expect(String(log.mock.calls[0][0])).not.toContain(TOKEN);
    expect(String(log.mock.calls[0][0])).not.toContain('Ab_-Ab_-');
  });

  it('AC-22: resolves and logs one line without the token when fetch throws synchronously', async () => {
    const log = vi.fn();
    const fetchFn = vi.fn(() => {
      throw new Error(`bad ${TOKEN}`);
    });

    await expect(sendTelegramAlert(telegram, 'hello', fetchFn as never, log)).resolves.toBeUndefined();

    expect(log).toHaveBeenCalledTimes(1);
    expect(String(log.mock.calls[0][0])).not.toContain(TOKEN);
  });

  it('AC-22: a wrong token (401 from Telegram) resolves and logs one line without the token', async () => {
    const log = vi.fn();
    const fetchFn = vi.fn(() =>
      Promise.resolve(new Response(`{"ok":false,"description":"Unauthorized ${TOKEN}"}`, { status: 401 })),
    );

    await expect(sendTelegramAlert(telegram, 'hello', fetchFn as never, log)).resolves.toBeUndefined();

    expect(log).toHaveBeenCalledTimes(1);
    expect(String(log.mock.calls[0][0])).not.toContain(TOKEN);
  });

  it('AC-22: a 500 from Telegram resolves and logs one line', async () => {
    const log = vi.fn();
    const fetchFn = vi.fn(() => Promise.resolve(new Response('oops', { status: 500 })));

    await expect(sendTelegramAlert(telegram, 'hello', fetchFn as never, log)).resolves.toBeUndefined();

    expect(log).toHaveBeenCalledTimes(1);
  });
});
