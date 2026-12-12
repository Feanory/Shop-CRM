import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readErrorTrackingConfig } from './error-tracking-config.js';
import { ErrorReporter } from './error-reporter.js';

const enabledConfig = (extra: Record<string, string> = {}) =>
  readErrorTrackingConfig(
    {
      ERROR_TRACKING_DSN: 'https://abc123key@errors.example.com/7',
      ERROR_TRACKING_URL: 'http://glitchtip:8000',
      ...extra,
    },
    vi.fn(),
  );

const okFetch = () => vi.fn(async (_url: string, _init?: RequestInit) => new Response(null, { status: 200 }));

// A fetch that never answers on its own but rejects when its signal aborts, like the real one.
const hangingFetch = () =>
  vi.fn(
    (_url: string, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
      }),
  );

const makeReporter = (
  fetchFn: ReturnType<typeof okFetch> | ReturnType<typeof hangingFetch>,
  extra: Record<string, string> = {},
) => new ErrorReporter(enabledConfig(extra), { fetch: fetchFn as unknown as typeof fetch });

interface Posted {
  url: string;
  headers: Headers;
  text: string;
  header: Record<string, unknown>;
  event: Record<string, any>;
}

const posted = (fetchFn: { mock: { calls: Array<[string, RequestInit?]> } }, index = 0): Posted => {
  const [url, init] = fetchFn.mock.calls[index];
  const text = String(init?.body);
  const lines = text.split('\n').filter((line) => line !== '');
  return {
    url,
    headers: new Headers(init?.headers),
    text,
    header: JSON.parse(lines[0]),
    event: JSON.parse(lines[2]),
  };
};

const errorWithStack = (message: string, name = 'TypeError') => {
  const error = new Error(message);
  error.name = name;
  error.stack = `${name}: ${message}\n    at foo (/app/src/a.ts:10:5)\n    at async bar (file:///app/src/b.ts:20:6)`;
  return error;
};

describe('ErrorReporter', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  describe('request', () => {
    it('posts the envelope to {ERROR_TRACKING_URL}/api/{projectId}/envelope/ with the key in X-Sentry-Auth', async () => {
      const fetchFn = okFetch();
      const reporter = makeReporter(fetchFn);
      reporter.report(errorWithStack('boom'), {});
      await reporter.flush(1000);

      expect(fetchFn).toHaveBeenCalledTimes(1);
      const request = posted(fetchFn);
      expect(request.url).toBe('http://glitchtip:8000/api/7/envelope/');
      expect(fetchFn.mock.calls[0][1]?.method).toBe('POST');
      expect(request.headers.get('X-Sentry-Auth')).toContain('sentry_key=abc123key');
    });
  });

  describe('event content', () => {
    it('AC-1: carries exception type, message, level error and environment production', async () => {
      const fetchFn = okFetch();
      const reporter = makeReporter(fetchFn);
      reporter.report(errorWithStack('boom'), {});
      await reporter.flush(1000);

      const { event } = posted(fetchFn);
      expect(event.level).toBe('error');
      expect(event.environment).toBe('production');
      expect(event.exception.values[0].type).toBe('TypeError');
      expect(event.exception.values[0].value).toBe('boom');
    });

    it('takes the stack frames from the Node stack parser (top of the stack is the last frame)', async () => {
      const fetchFn = okFetch();
      const reporter = makeReporter(fetchFn);
      reporter.report(errorWithStack('boom'), {});
      await reporter.flush(1000);

      const frames = posted(fetchFn).event.exception.values[0].stacktrace.frames;
      const last = frames[frames.length - 1];
      expect(last.function).toBe('foo');
      expect(last.filename).toBe('/app/src/a.ts');
      expect(last.lineno).toBe(10);
      expect(last.colno).toBe(5);
      const first = frames[0];
      expect(first.function).toBe('bar');
      expect(first.filename).toBe('/app/src/b.ts');
    });

    it('AC-16: replaces phones and emails in the message with [прибрано]', async () => {
      const fetchFn = okFetch();
      const reporter = makeReporter(fetchFn);
      reporter.report(errorWithStack('No client +380671234567 / 0501112233 / anna@example.com'), {});
      await reporter.flush(1000);

      const value = posted(fetchFn).event.exception.values[0].value;
      expect(value).toBe('No client [прибрано] / [прибрано] / [прибрано]');
      expect(posted(fetchFn).text).not.toContain('380671234567');
      expect(posted(fetchFn).text).not.toContain('anna@example.com');
    });

    it('AC-16: shortens a Prisma message to first line, last line and code', async () => {
      class PrismaClientKnownRequestError extends Error {
        code = 'P2002';
      }
      const error = new PrismaClientKnownRequestError(
        [
          '',
          'Invalid `prisma.client.create()` invocation:',
          '{ data: { name: "Hidden Argument Value", phone: "SECRETARG" } }',
          'Unique constraint failed on the fields: (`phone`)',
        ].join('\n'),
      );
      error.name = 'PrismaClientKnownRequestError';
      const fetchFn = okFetch();
      const reporter = makeReporter(fetchFn);
      reporter.report(error, {});
      await reporter.flush(1000);

      const request = posted(fetchFn);
      const value = request.event.exception.values[0].value as string;
      expect(value).toContain('Invalid `prisma.client.create()` invocation:');
      expect(value).toContain('Unique constraint failed on the fields: (`phone`)');
      expect(value).toContain('P2002');
      expect(request.text).not.toContain('SECRETARG');
      expect(request.text).not.toContain('Hidden Argument Value');
    });

    it('sets release from SOURCE_COMMIT and omits it when there is none', async () => {
      const withRelease = okFetch();
      const first = makeReporter(withRelease, { SOURCE_COMMIT: 'abc1234' });
      first.report(errorWithStack('boom'), {});
      await first.flush(1000);
      expect(posted(withRelease).event.release).toBe('abc1234');

      const without = okFetch();
      const second = makeReporter(without);
      second.report(errorWithStack('boom'), {});
      await second.flush(1000);
      expect(posted(without).event.release).toBeUndefined();
    });

    it('puts route, section and tool into tags', async () => {
      const fetchFn = okFetch();
      const reporter = makeReporter(fetchFn);
      reporter.report(errorWithStack('boom'), {
        route: 'POST /api/sales/:id/return',
        section: 'sales',
        tool: 'find_product',
      });
      await reporter.flush(1000);

      const { tags } = posted(fetchFn).event;
      expect(tags.route).toBe('POST /api/sales/:id/return');
      expect(tags.section).toBe('sales');
      expect(tags.tool).toBe('find_product');
    });

    it('accepts a thrown string or undefined without throwing and still sends an event', async () => {
      const fetchFn = okFetch();
      const reporter = makeReporter(fetchFn);
      expect(() => reporter.report('just a string', {})).not.toThrow();
      expect(() => reporter.report(undefined, {})).not.toThrow();
      await reporter.flush(1000);
      expect(fetchFn).toHaveBeenCalledTimes(2);
    });
  });

  describe('warn', () => {
    it('AC-3: sends level warning with the message, the error text and the context', async () => {
      const fetchFn = okFetch();
      const reporter = makeReporter(fetchFn);
      reporter.warn('Fiscalization failed', errorWithStack('PRRO is down', 'Error'), {
        kind: 'sale',
        number: 'S-000123',
      });
      await reporter.flush(1000);

      const request = posted(fetchFn);
      expect(request.event.level).toBe('warning');
      expect(request.text).toContain('Fiscalization failed');
      expect(request.event.exception.values[0].value).toBe('PRRO is down');
      expect(request.text).toContain('S-000123');
    });

    it('AC-3a: uses the fingerprint ["fiscalization-failed"] for a sale and for a return', async () => {
      const fetchFn = okFetch();
      const reporter = makeReporter(fetchFn);
      reporter.warn('Fiscalization failed', new Error('x'), { kind: 'sale', number: 'S-1' });
      reporter.warn('Fiscalization failed', new Error('y'), { kind: 'return', number: 'R-1' });
      await reporter.flush(1000);

      expect(posted(fetchFn, 0).event.fingerprint).toEqual(['fiscalization-failed']);
      expect(posted(fetchFn, 1).event.fingerprint).toEqual(['fiscalization-failed']);
    });

    it('report does not set a fingerprint', async () => {
      const fetchFn = okFetch();
      const reporter = makeReporter(fetchFn);
      reporter.report(new Error('x'), {});
      await reporter.flush(1000);
      expect(posted(fetchFn).event.fingerprint).toBeUndefined();
    });

    it('never throws and does not wait', () => {
      const reporter = makeReporter(hangingFetch());
      let result: unknown = 'unset';
      expect(() => {
        result = reporter.warn('Fiscalization failed', new Error('x'), { kind: 'sale', number: 'S-1' });
      }).not.toThrow();
      expect(result).toBeUndefined();
    });
  });

  describe('AC-18: user', () => {
    it('sends { id, role } for a logged-in user', async () => {
      const fetchFn = okFetch();
      const reporter = makeReporter(fetchFn);
      reporter.report(new Error('x'), { user: { id: 'user-1', role: 'SELLER' } });
      await reporter.flush(1000);
      expect(posted(fetchFn).event.user).toEqual({ id: 'user-1', role: 'SELLER' });
    });

    it('also tags the role, because GlitchTip keeps only the standard user fields', async () => {
      const fetchFn = okFetch();
      const reporter = makeReporter(fetchFn);
      reporter.report(new Error('x'), { user: { id: 'user-1', role: 'SELLER' } });
      await reporter.flush(1000);
      expect(posted(fetchFn).event.tags.role).toBe('SELLER');
    });

    it('adds no role tag when there is no user', async () => {
      const fetchFn = okFetch();
      const reporter = makeReporter(fetchFn);
      reporter.report(new Error('x'), {});
      await reporter.flush(1000);
      expect(posted(fetchFn).event.tags.role).toBeUndefined();
    });

    it('sends { id: "mcp" } for an MCP request', async () => {
      const fetchFn = okFetch();
      const reporter = makeReporter(fetchFn);
      reporter.report(new Error('x'), { user: { id: 'mcp' } });
      await reporter.flush(1000);
      expect(posted(fetchFn).event.user).toEqual({ id: 'mcp' });
    });

    it('sends no user without a login', async () => {
      const fetchFn = okFetch();
      const reporter = makeReporter(fetchFn);
      reporter.report(new Error('x'), {});
      await reporter.flush(1000);
      expect(posted(fetchFn).event.user).toBeUndefined();
    });
  });

  describe('AC-17: what is never sent', () => {
    it('has no body, query, headers, cookies, tokens or IP, even when the error carries them', async () => {
      const error = errorWithStack('boom') as Error & Record<string, unknown>;
      error.body = { phone: 'BODYVALUE' };
      error.query = 'q=QUERYVALUE';
      error.headers = { cookie: 'COOKIEVALUE', authorization: 'Bearer AUTHVALUE', 'x-api-token': 'APITOKENVALUE' };
      error.request = { ip: '10.9.8.7', url: '/api/sales?secret=URLQUERY' };
      error.ip = '10.9.8.7';
      const fetchFn = okFetch();
      const reporter = makeReporter(fetchFn);
      reporter.report(error, { route: 'POST /api/sales', user: { id: 'user-1', role: 'OWNER' } });
      await reporter.flush(1000);

      const request = posted(fetchFn);
      for (const forbidden of [
        'BODYVALUE',
        'QUERYVALUE',
        'COOKIEVALUE',
        'AUTHVALUE',
        'APITOKENVALUE',
        '10.9.8.7',
        'URLQUERY',
      ]) {
        expect(request.text).not.toContain(forbidden);
      }
      expect(request.event.request).toBeUndefined();
      expect(Object.keys(request.event.user).sort()).toEqual(['id', 'role']);
    });
  });

  describe('AC-25: never waits, never throws', () => {
    it('report returns undefined immediately while fetch is still pending', () => {
      const fetchFn = hangingFetch();
      const reporter = makeReporter(fetchFn);
      let result: unknown = 'unset';
      expect(() => {
        result = reporter.report(new Error('x'), {});
      }).not.toThrow();
      expect(result).toBeUndefined();
    });

    it('survives fetch that throws synchronously, rejects, or answers 500', async () => {
      const throwing = vi.fn(() => {
        throw new Error('sync boom');
      });
      const rejecting = vi.fn(async () => {
        throw new Error('network down');
      });
      const failing = vi.fn(async () => new Response('no', { status: 500 }));
      for (const fetchFn of [throwing, rejecting, failing]) {
        const reporter = new ErrorReporter(enabledConfig(), { fetch: fetchFn as unknown as typeof fetch });
        expect(() => reporter.report(new Error('x'), {})).not.toThrow();
        await expect(reporter.flush(1000)).resolves.not.toThrow();
      }
    });

    it('drops events when 20 are already waiting', async () => {
      const fetchFn = hangingFetch();
      const reporter = makeReporter(fetchFn);
      for (let i = 0; i < 25; i += 1) {
        reporter.report(new Error(`e${i}`), {});
      }
      await vi.advanceTimersByTimeAsync(0);
      expect(fetchFn).toHaveBeenCalledTimes(20);
    });

    it('gives up after 5 s: aborts the request and accepts new events again', async () => {
      const fetchFn = hangingFetch();
      const reporter = makeReporter(fetchFn);
      for (let i = 0; i < 20; i += 1) {
        reporter.report(new Error(`e${i}`), {});
      }
      await vi.advanceTimersByTimeAsync(4999);
      const signals = fetchFn.mock.calls.map((call) => call[1]?.signal);
      expect(signals.every((signal) => signal?.aborted === false)).toBe(true);

      await vi.advanceTimersByTimeAsync(1);
      expect(signals.every((signal) => signal?.aborted === true)).toBe(true);

      reporter.report(new Error('after'), {});
      await vi.advanceTimersByTimeAsync(0);
      expect(fetchFn).toHaveBeenCalledTimes(21);
    });
  });

  describe('flush', () => {
    it('resolves at once when nothing is waiting', async () => {
      const reporter = makeReporter(okFetch());
      await expect(reporter.flush(2000)).resolves.not.toThrow();
    });

    it('resolves when the queue becomes empty, before the time is up', async () => {
      let answer: (response: Response) => void = () => {};
      const fetchFn = vi.fn(
        (_url: string, _init?: RequestInit) =>
          new Promise<Response>((resolve) => {
            answer = resolve;
          }),
      );
      const reporter = makeReporter(fetchFn);
      reporter.report(new Error('x'), {});

      let done = false;
      void reporter.flush(2000).then(() => {
        done = true;
      });
      await vi.advanceTimersByTimeAsync(500);
      expect(done).toBe(false);

      answer(new Response(null, { status: 200 }));
      await vi.advanceTimersByTimeAsync(0);
      expect(done).toBe(true);
    });

    it('resolves when the time is up even if the request is still pending', async () => {
      const reporter = makeReporter(hangingFetch());
      reporter.report(new Error('x'), {});

      let done = false;
      void reporter.flush(2000).then(() => {
        done = true;
      });
      await vi.advanceTimersByTimeAsync(1999);
      expect(done).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(done).toBe(true);
    });
  });

  describe('AC-24: disabled', () => {
    it('sends nothing, never throws, and flush resolves', async () => {
      const fetchFn = okFetch();
      const reporter = new ErrorReporter(readErrorTrackingConfig({}, vi.fn()), {
        fetch: fetchFn as unknown as typeof fetch,
      });
      expect(() => reporter.report(new Error('x'), {})).not.toThrow();
      expect(() =>
        reporter.warn('Fiscalization failed', new Error('x'), { kind: 'sale', number: 'S-1' }),
      ).not.toThrow();
      await expect(reporter.flush(2000)).resolves.not.toThrow();
      await vi.advanceTimersByTimeAsync(10_000);
      expect(fetchFn).not.toHaveBeenCalled();
    });
  });
});
