import { describe, expect, it } from 'vitest';
import { SESSION_COOKIE, clearedSessionCookie, parseCookies, sessionCookie } from './session-cookie.js';

describe('SESSION_COOKIE', () => {
  it('is crm_session', () => {
    expect(SESSION_COOKIE).toBe('crm_session');
  });
});

describe('parseCookies', () => {
  it('parses several pairs into a map', () => {
    expect(parseCookies('a=1; crm_session=tok-en_1; b=two')).toEqual({ a: '1', crm_session: 'tok-en_1', b: 'two' });
  });

  it('returns an empty object for undefined or empty header', () => {
    expect(parseCookies(undefined)).toEqual({});
    expect(parseCookies('')).toEqual({});
  });

  it('keeps "=" inside a value and trims whitespace', () => {
    expect(parseCookies('  x = a=b ;y=2')).toEqual({ x: 'a=b', y: '2' });
  });

  it('ignores pairs without a name or without "="', () => {
    expect(parseCookies('junk; =novalue; ok=1')).toEqual({ ok: '1' });
  });

  it('takes the first value when a name repeats', () => {
    expect(parseCookies('a=1; a=2')).toEqual({ a: '1' });
  });
});

describe('sessionCookie', () => {
  it('builds the cookie with HttpOnly, SameSite=Strict, Path=/api and 30-day Max-Age, no Secure', () => {
    expect(sessionCookie('tok', { secure: false })).toBe(
      'crm_session=tok; HttpOnly; SameSite=Strict; Path=/api; Max-Age=2592000',
    );
  });

  it('appends Secure when secure is true', () => {
    expect(sessionCookie('tok', { secure: true })).toBe(
      'crm_session=tok; HttpOnly; SameSite=Strict; Path=/api; Max-Age=2592000; Secure',
    );
  });
});

describe('clearedSessionCookie', () => {
  it('empties the cookie with Max-Age=0 on Path=/api', () => {
    const header = clearedSessionCookie();
    expect(header).toContain('crm_session=;');
    expect(header).toContain('Max-Age=0');
    expect(header).toContain('Path=/api');
  });
});
