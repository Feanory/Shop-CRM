import { describe, expect, it } from 'vitest';
import { BROWSER_DSN, intakeEnvelope } from './envelope-intake.js';

const REAL_DSN = 'http://realkey@glitchtip:8000/7';

interface Item {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
}

const buildEnvelope = (
  items: Item[],
  header: Record<string, unknown> = { dsn: BROWSER_DSN, sdk: { name: 'sentry.javascript.browser' } },
): string => {
  const lines = [JSON.stringify(header)];
  for (const item of items) {
    lines.push(JSON.stringify(item.header));
    lines.push(JSON.stringify(item.payload));
  }
  return lines.join('\n') + '\n';
};

const eventItem = (payload: Record<string, unknown>): Item => ({ header: { type: 'event' }, payload });

const parseBody = (body: string): { header: Record<string, unknown>; items: Item[] } => {
  const lines = body.split('\n').filter((line) => line !== '');
  const header = JSON.parse(lines[0]) as Record<string, unknown>;
  const items: Item[] = [];
  for (let i = 1; i < lines.length; i += 2) {
    items.push({
      header: JSON.parse(lines[i]) as Record<string, unknown>,
      payload: JSON.parse(lines[i + 1]) as Record<string, unknown>,
    });
  }
  return { header, items };
};

const accept = (text: string) => {
  const result = intakeEnvelope(text, REAL_DSN);
  if (!result.valid) {
    throw new Error('expected a valid envelope');
  }
  return result;
};

describe('intakeEnvelope', () => {
  it('AC-12: rewrites the header dsn to the real internal one and keeps the event', () => {
    const text = buildEnvelope([eventItem({ event_id: 'abc', message: 'boom', level: 'error' })]);

    const result = accept(text);

    expect(result.body).toBeDefined();
    const parsed = parseBody(result.body as string);
    expect(parsed.header.dsn).toBe(REAL_DSN);
    expect(parsed.header.sdk).toEqual({ name: 'sentry.javascript.browser' });
    expect(parsed.items).toHaveLength(1);
    expect(parsed.items[0].header.type).toBe('event');
    expect(parsed.items[0].payload).toMatchObject({ event_id: 'abc', message: 'boom', level: 'error' });
    expect(result.body).not.toContain('errors.invalid');
  });

  it.each([
    ['empty text', ''],
    ['plain text', 'hello world'],
    ['a JSON array header', '[1,2]\n'],
    ['a header without dsn', JSON.stringify({ sdk: {} }) + '\n' + JSON.stringify({ type: 'event' }) + '\n{}\n'],
    ['a JSON string header', '"https://crm@errors.invalid/1"\n'],
  ])('AC-15: rejects %s', (_name, text) => {
    expect(intakeEnvelope(text, REAL_DSN).valid).toBe(false);
  });

  it.each([
    ['another host', 'https://crm@evil.example/1'],
    ['another project', 'https://crm@errors.invalid/2'],
    ['another key', 'https://other@errors.invalid/1'],
    ['the real dsn', REAL_DSN],
  ])('AC-15: rejects an envelope addressed to %s', (_name, dsn) => {
    const text = buildEnvelope([eventItem({ message: 'x' })], { dsn });

    expect(intakeEnvelope(text, REAL_DSN).valid).toBe(false);
  });

  it('AC-15: validity does not depend on tracking being configured (empty internal dsn)', () => {
    const text = buildEnvelope([eventItem({ message: 'x' })]);

    expect(intakeEnvelope(text, '').valid).toBe(true);
    expect(intakeEnvelope('nope', '').valid).toBe(false);
  });

  it('AC-19: keeps only event items', () => {
    const text = buildEnvelope([
      { header: { type: 'session' }, payload: { sid: '1', status: 'ok' } },
      eventItem({ message: 'kept' }),
      { header: { type: 'client_report' }, payload: { discarded_events: [] } },
      { header: { type: 'transaction' }, payload: { transaction: 't' } },
    ]);

    const parsed = parseBody(accept(text).body as string);

    expect(parsed.items.map((item) => item.header.type)).toEqual(['event']);
    expect(parsed.items[0].payload.message).toBe('kept');
  });

  it('AC-19: an envelope without event items is valid and has nothing to forward', () => {
    const text = buildEnvelope([{ header: { type: 'session' }, payload: { sid: '1' } }]);

    const result = accept(text);

    expect(result.body).toBeUndefined();
  });

  it('AC-19: scrubs every string in the event, nested ones too', () => {
    const text = buildEnvelope([
      eventItem({
        message: 'call +380671234567 now',
        exception: {
          values: [
            { type: 'Error', value: 'mail anna@example.com failed', stacktrace: { frames: [{ filename: 'app.js' }] } },
          ],
        },
        tags: { section: 'reports', who: '0671234567' },
        extra: { list: ['380671234567', 'ok'], deep: { email: 'a@b.ua' } },
      }),
    ]);

    const body = accept(text).body as string;
    const payload = parseBody(body).items[0].payload as {
      message: string;
      exception: { values: Array<{ value: string }> };
      tags: Record<string, string>;
      extra: { list: string[]; deep: { email: string } };
    };

    expect(payload.message).toBe('call [прибрано] now');
    expect(payload.exception.values[0].value).toBe('mail [прибрано] failed');
    expect(payload.tags).toEqual({ section: 'reports', who: '[прибрано]' });
    expect(payload.extra.list).toEqual(['[прибрано]', 'ok']);
    expect(payload.extra.deep.email).toBe('[прибрано]');
    expect(body).not.toMatch(/380671234567|0671234567|@example\.com|a@b\.ua/);
  });

  it('AC-19: drops request and breadcrumbs from the event', () => {
    const text = buildEnvelope([
      eventItem({
        message: 'x',
        request: { url: 'https://crm.example/sales?phone=0671234567', headers: { Cookie: 'sid=1' } },
        breadcrumbs: [{ category: 'ui.click', message: 'button.pay' }],
      }),
    ]);

    const payload = parseBody(accept(text).body as string).items[0].payload;

    expect(payload).not.toHaveProperty('request');
    expect(payload).not.toHaveProperty('breadcrumbs');
    expect(payload.message).toBe('x');
  });

  it('AC-19: keeps only id and role of the user', () => {
    const text = buildEnvelope([
      eventItem({
        message: 'x',
        user: { id: '5', role: 'SELLER', email: 'a@b.ua', username: 'olena', ip_address: '1.2.3.4', name: 'Олена' },
      }),
    ]);

    const payload = parseBody(accept(text).body as string).items[0].payload;

    expect(payload.user).toEqual({ id: '5', role: 'SELLER' });
  });

  it('AC-19: a user without id and role is dropped entirely', () => {
    const text = buildEnvelope([eventItem({ message: 'x', user: { ip_address: '{{auto}}', email: 'a@b.ua' } })]);

    const payload = parseBody(accept(text).body as string).items[0].payload;

    const user = payload.user as Record<string, unknown> | undefined;
    expect(user === undefined || Object.keys(user).length === 0).toBe(true);
  });

  it('AC-19: several events are all kept, each cleaned', () => {
    const text = buildEnvelope([
      eventItem({ message: 'one 0671234567', breadcrumbs: [{ message: 'a' }] }),
      eventItem({ message: 'two', request: { url: 'u' } }),
    ]);

    const parsed = parseBody(accept(text).body as string);

    expect(parsed.items.map((item) => item.payload.message)).toEqual(['one [прибрано]', 'two']);
    for (const item of parsed.items) {
      expect(item.payload).not.toHaveProperty('breadcrumbs');
      expect(item.payload).not.toHaveProperty('request');
    }
  });
});
