import * as Sentry from '@sentry/browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/request';
import {
  BROWSER_DSN,
  beforeSend,
  buildSentryOptions,
  captureRenderError,
  setTrackedUser,
  startErrorTracking,
} from './errorTracking';

vi.mock('@sentry/browser', () => ({ init: vi.fn(), captureException: vi.fn(), setUser: vi.fn(), setTag: vi.fn() }));

const integration = (name: string) => ({ name });
const defaultIntegrations = [
  'InboundFilters',
  'FunctionToString',
  'BrowserApiErrors',
  'Breadcrumbs',
  'GlobalHandlers',
  'LinkedErrors',
  'Dedupe',
  'HttpContext',
].map(integration);

describe('buildSentryOptions', () => {
  const options = buildSentryOptions('https://key@glitch.example/1');

  it('passes the dsn and sends events through the API tunnel with the CSRF header', () => {
    expect(options.dsn).toBe('https://key@glitch.example/1');
    expect(options.tunnel).toBe('/api/errors/envelope');
    expect(options.transportOptions.headers).toEqual({ 'X-Requested-With': 'crm' });
  });

  it('AC-19: does not send default PII', () => {
    expect(options.sendDefaultPii).toBe(false);
  });

  it('AC-19: keeps only globalHandlers, linkedErrors and dedupe (no breadcrumbs that record input)', () => {
    const kept = options.integrations(defaultIntegrations).map((i: { name: string }) => i.name);
    expect(kept.sort()).toEqual(['Dedupe', 'GlobalHandlers', 'LinkedErrors']);
  });

  it('uses beforeSend from this module', () => {
    expect(options.beforeSend).toBe(beforeSend);
  });
});

describe('beforeSend', () => {
  it('AC-9: keeps an unhandled error that is not an API error', () => {
    const event = { exception: { values: [{ type: 'TypeError', value: 'x is undefined' }] } };

    expect(beforeSend(event, { originalException: new TypeError('x is undefined') })).toBe(event);
  });

  it('AC-9: keeps an event without originalException (rejected promise with a string)', () => {
    const event = { message: 'boom' };

    expect(beforeSend(event, {})).toBe(event);
  });

  it('AC-10: drops an ApiError with an HTTP status', () => {
    expect(beforeSend({ message: 'x' }, { originalException: new ApiError('Not found', 404) })).toBeNull();
    expect(beforeSend({ message: 'x' }, { originalException: new ApiError('Boom', 500) })).toBeNull();
  });

  it('AC-10: drops an ApiError with status 0 (server unreachable)', () => {
    expect(beforeSend({ message: 'x' }, { originalException: new ApiError('Failed to fetch', 0) })).toBeNull();
  });

  it('AC-11: keeps an error from the login screen (event has no user)', () => {
    const event = { exception: { values: [{ type: 'Error', value: 'render failed' }] } };

    expect(beforeSend(event, { originalException: new Error('render failed') })).not.toBeNull();
  });

  it('AC-16: cleans phone and email in the message and exception values', () => {
    const event = {
      message: 'Client 0671234567 failed',
      exception: { values: [{ type: 'Error', value: 'mail anna@example.com, tel +380671234567' }] },
    };

    const result = beforeSend(event, { originalException: new Error('x') });

    expect(result?.message).toBe('Client [прибрано] failed');
    expect(result?.exception?.values?.[0].value).toBe('mail [прибрано], tel [прибрано]');
  });

  it('AC-16: leaves a 13-digit barcode in the text', () => {
    const event = { exception: { values: [{ type: 'Error', value: 'barcode 4820000000019' }] } };

    const result = beforeSend(event, { originalException: new Error('x') });

    expect(result?.exception?.values?.[0].value).toBe('barcode 4820000000019');
  });
});

describe('startErrorTracking', () => {
  it('calls Sentry.init once with the dsn, tunnel and beforeSend from buildSentryOptions', () => {
    startErrorTracking();

    expect(Sentry.init).toHaveBeenCalledTimes(1);
    const options = vi.mocked(Sentry.init).mock.calls[0][0];
    const expected = buildSentryOptions(BROWSER_DSN);
    expect(options?.dsn).toBe(expected.dsn);
    expect(options?.tunnel).toBe(expected.tunnel);
    expect(options?.beforeSend).toBe(beforeSend);
  });
});

describe('captureRenderError', () => {
  beforeEach(() => {
    vi.mocked(Sentry.captureException).mockReset();
  });

  it('AC-8: sends the error to Sentry with the section tag', () => {
    const error = new Error('boom');

    captureRenderError(error, 'products');

    expect(Sentry.captureException).toHaveBeenCalledWith(error, { tags: { section: 'products' } });
  });
});

describe('setTrackedUser', () => {
  beforeEach(() => {
    vi.mocked(Sentry.setUser).mockReset();
  });

  it('AC-19: passes only id and role, not name or login', () => {
    setTrackedUser({ id: 1, role: 'OWNER', name: 'Олена Власниця', login: 'olena' } as { id: number; role: string });

    expect(Sentry.setUser).toHaveBeenCalledWith({ id: 1, role: 'OWNER' });
  });

  it('AC-18: also tags the role, because GlitchTip keeps only the standard user fields', () => {
    setTrackedUser({ id: 1, role: 'SELLER' });

    expect(Sentry.setTag).toHaveBeenCalledWith('role', 'SELLER');
  });

  it('AC-18: clears the role tag on logout', () => {
    setTrackedUser(null);

    expect(Sentry.setTag).toHaveBeenCalledWith('role', undefined);
  });

  it('AC-19: clears the user with null', () => {
    setTrackedUser(null);

    expect(Sentry.setUser).toHaveBeenCalledWith(null);
  });
});
