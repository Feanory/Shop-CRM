import { describe, expect, it } from 'vitest';
import { firstOwnerFromEnv, readAuthEnv } from './startup-config.js';

const LONG_TOKEN = 'a'.repeat(32);

describe('readAuthEnv', () => {
  it('returns the owner credentials, the token and cookieSecure from env', () => {
    const result = readAuthEnv({
      OWNER_LOGIN: 'owner',
      OWNER_PASSWORD: 'secret-pass',
      MCP_API_TOKEN: LONG_TOKEN,
      COOKIE_SECURE: 'false',
    });

    expect(result).toEqual({
      ownerLogin: 'owner',
      ownerPassword: 'secret-pass',
      mcpToken: LONG_TOKEN,
      cookieSecure: false,
    });
  });

  it('AC-35: unset or empty MCP_API_TOKEN means token access is off (mcpToken undefined)', () => {
    expect(readAuthEnv({}).mcpToken).toBeUndefined();
    expect(readAuthEnv({ MCP_API_TOKEN: '' }).mcpToken).toBeUndefined();
  });

  it('empty OWNER_LOGIN / OWNER_PASSWORD (compose passes "") are treated as not set', () => {
    const result = readAuthEnv({ OWNER_LOGIN: '', OWNER_PASSWORD: '' });

    expect(result.ownerLogin).toBeUndefined();
    expect(result.ownerPassword).toBeUndefined();
  });

  it('AC-36: throws "MCP_API_TOKEN must be at least 32 characters" for a short token', () => {
    expect(() => readAuthEnv({ MCP_API_TOKEN: 'a'.repeat(31) })).toThrow(
      'MCP_API_TOKEN must be at least 32 characters',
    );
  });

  it('AC-36: a token of exactly 32 characters is accepted', () => {
    expect(readAuthEnv({ MCP_API_TOKEN: LONG_TOKEN }).mcpToken).toBe(LONG_TOKEN);
  });

  it('COOKIE_SECURE defaults to true when NODE_ENV=production', () => {
    expect(readAuthEnv({ NODE_ENV: 'production' }).cookieSecure).toBe(true);
    expect(readAuthEnv({ NODE_ENV: 'production', COOKIE_SECURE: '' }).cookieSecure).toBe(true);
  });

  it('COOKIE_SECURE defaults to false outside production', () => {
    expect(readAuthEnv({}).cookieSecure).toBe(false);
    expect(readAuthEnv({ NODE_ENV: 'development' }).cookieSecure).toBe(false);
  });

  it('explicit COOKIE_SECURE wins over NODE_ENV', () => {
    expect(readAuthEnv({ NODE_ENV: 'production', COOKIE_SECURE: 'false' }).cookieSecure).toBe(false);
    expect(readAuthEnv({ NODE_ENV: 'development', COOKIE_SECURE: 'true' }).cookieSecure).toBe(true);
  });
});

describe('firstOwnerFromEnv', () => {
  it('AC-30: returns the normalized login and the password for valid env', () => {
    expect(firstOwnerFromEnv({ OWNER_LOGIN: ' Owner ', OWNER_PASSWORD: 'secret-pass' })).toEqual({
      login: 'owner',
      password: 'secret-pass',
    });
  });

  it('AC-32: returns null when OWNER_LOGIN is not set', () => {
    expect(firstOwnerFromEnv({ OWNER_PASSWORD: 'secret-pass' })).toBeNull();
  });

  it('AC-32: returns null when OWNER_PASSWORD is not set', () => {
    expect(firstOwnerFromEnv({ OWNER_LOGIN: 'owner' })).toBeNull();
  });

  it.each(['admin@shop', 'ab', '', 'a'.repeat(33)])('AC-32: returns null for invalid login %j', (login) => {
    expect(firstOwnerFromEnv({ OWNER_LOGIN: login, OWNER_PASSWORD: 'secret-pass' })).toBeNull();
  });

  it('AC-32: returns null for a 7-character password, accepts 8', () => {
    expect(firstOwnerFromEnv({ OWNER_LOGIN: 'owner', OWNER_PASSWORD: '1234567' })).toBeNull();
    expect(firstOwnerFromEnv({ OWNER_LOGIN: 'owner', OWNER_PASSWORD: '12345678' })).toEqual({
      login: 'owner',
      password: '12345678',
    });
  });
});
