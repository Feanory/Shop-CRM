import { describe, it, expect } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import {
  isValidLogin,
  nameKey,
  normalizeLogin,
  parseCreateUser,
  parsePassword,
  parseUpdateUser,
} from './user-input.js';

const NAME_REQUIRED = { code: 'NAME_REQUIRED', message: 'Enter a name' };
const NAME_TOO_LONG = { code: 'NAME_TOO_LONG', message: 'Name: up to 50 characters' };
const LOGIN_INVALID = { code: 'LOGIN_INVALID', message: 'Login: 3–32 characters, Latin letters, digits, . _ -' };
const PASSWORD_SHORT = { code: 'PASSWORD_TOO_SHORT', message: 'Password must be at least 8 characters' };
const ROLE_UNKNOWN = { code: 'ROLE_UNKNOWN', message: 'Unknown role' };

const valid = { name: 'Іван', login: 'ivan', password: 'sklad2026', role: 'SELLER' };

const responseOf = (fn: () => unknown): Record<string, unknown> => {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(BadRequestException);
    return (error as BadRequestException).getResponse() as Record<string, unknown>;
  }
  throw new Error('did not throw');
};

/** The single reported problem: one coded item, with the top-level code and an English message. */
const messageOf = (fn: () => unknown): { code: unknown; message: unknown } => {
  const response = responseOf(fn);
  expect(response.statusCode).toBe(400);
  expect(response.errors).toHaveLength(1);
  expect(response.message).toHaveLength(1);
  return { code: response.code, message: (response.message as string[])[0] };
};

/** Every reported problem as { code, message }, in the order sent. */
const itemsOf = (fn: () => unknown): unknown[] => responseOf(fn).errors as unknown[];

describe('normalizeLogin / nameKey', () => {
  it('AC-3: normalizeLogin trims and lowercases', () => {
    expect(normalizeLogin(' Olena ')).toBe('olena');
  });

  it('AC-3: nameKey trims and lowercases (Cyrillic)', () => {
    expect(nameKey(' Олена ')).toBe('олена');
    expect(nameKey('ОЛЕНА')).toBe('олена');
  });
});

describe('isValidLogin', () => {
  it.each([
    ['ab', false],
    ['abc', true],
    ['a'.repeat(32), true],
    ['a'.repeat(33), false],
    ['ол.ена', false],
    ['olena_k-1.x', true],
    ['ol ena', false],
    ['olena@x', false],
    ['', false],
  ])('AC-24: %s -> %s', (login, expected) => {
    expect(isValidLogin(login)).toBe(expected);
  });
});

describe('parsePassword', () => {
  it('AC-24: rejects 7 characters', () => {
    expect(messageOf(() => parsePassword('1234567'))).toEqual(PASSWORD_SHORT);
  });

  it('AC-24: accepts 8 characters and returns it unchanged', () => {
    expect(parsePassword('12345678')).toBe('12345678');
    expect(parsePassword(' 1234567 ')).toBe(' 1234567 ');
  });

  it('rejects non-strings and undefined', () => {
    expect(messageOf(() => parsePassword(undefined))).toEqual(PASSWORD_SHORT);
    expect(messageOf(() => parsePassword(12345678))).toEqual(PASSWORD_SHORT);
  });
});

describe('parseCreateUser', () => {
  it('returns normalized data', () => {
    const result = parseCreateUser({ ...valid, name: '  Іван  ', login: '  Ivan_K ' });
    expect(result).toMatchObject({
      name: 'Іван',
      login: 'ivan_k',
      password: 'sklad2026',
      role: 'SELLER',
    });
  });

  it('accepts role OWNER', () => {
    expect(parseCreateUser({ ...valid, role: 'OWNER' }).role).toBe('OWNER');
  });

  it('AC-24: name of only spaces or missing -> NAME_REQUIRED', () => {
    expect(messageOf(() => parseCreateUser({ ...valid, name: '   ' }))).toEqual(NAME_REQUIRED);
    expect(messageOf(() => parseCreateUser({ ...valid, name: '' }))).toEqual(NAME_REQUIRED);
    expect(messageOf(() => parseCreateUser({ ...valid, name: undefined }))).toEqual(NAME_REQUIRED);
  });

  it('AC-24: name 50 chars ok, 51 chars rejected, measured after trim', () => {
    expect(parseCreateUser({ ...valid, name: 'я'.repeat(50) }).name).toBe('я'.repeat(50));
    expect(parseCreateUser({ ...valid, name: ` ${'я'.repeat(50)} ` }).name).toBe('я'.repeat(50));
    expect(messageOf(() => parseCreateUser({ ...valid, name: 'я'.repeat(51) }))).toEqual(NAME_TOO_LONG);
  });

  it('AC-24: login 2 chars rejected, 3 and 32 accepted, 33 rejected', () => {
    expect(messageOf(() => parseCreateUser({ ...valid, login: 'ab' }))).toEqual(LOGIN_INVALID);
    expect(parseCreateUser({ ...valid, login: 'abc' }).login).toBe('abc');
    expect(parseCreateUser({ ...valid, login: 'a'.repeat(32) }).login).toBe('a'.repeat(32));
    expect(messageOf(() => parseCreateUser({ ...valid, login: 'a'.repeat(33) }))).toEqual(LOGIN_INVALID);
  });

  it('AC-24: login length is measured after trim', () => {
    expect(parseCreateUser({ ...valid, login: ` ${'a'.repeat(32)} ` }).login).toBe('a'.repeat(32));
    expect(messageOf(() => parseCreateUser({ ...valid, login: ' ab ' }))).toEqual(LOGIN_INVALID);
  });

  it('AC-24: Cyrillic, spaces inside, or missing login rejected', () => {
    expect(messageOf(() => parseCreateUser({ ...valid, login: 'олена' }))).toEqual(LOGIN_INVALID);
    expect(messageOf(() => parseCreateUser({ ...valid, login: 'ol ena' }))).toEqual(LOGIN_INVALID);
    expect(messageOf(() => parseCreateUser({ ...valid, login: undefined }))).toEqual(LOGIN_INVALID);
  });

  it('AC-24: password 7 rejected, 8 accepted', () => {
    expect(messageOf(() => parseCreateUser({ ...valid, password: '1234567' }))).toEqual(PASSWORD_SHORT);
    expect(parseCreateUser({ ...valid, password: '12345678' }).password).toBe('12345678');
  });

  it('rejects unknown or missing role', () => {
    expect(messageOf(() => parseCreateUser({ ...valid, role: 'ADMIN' }))).toEqual(ROLE_UNKNOWN);
    expect(messageOf(() => parseCreateUser({ ...valid, role: 'seller' }))).toEqual(ROLE_UNKNOWN);
    expect(messageOf(() => parseCreateUser({ ...valid, role: undefined }))).toEqual(ROLE_UNKNOWN);
  });

  it('AC-15: reports every failing field in order name, login, password, role', () => {
    const allBad = { name: '', login: 'x', password: '1', role: 'X' };
    const response = responseOf(() => parseCreateUser(allBad));

    expect(response.statusCode).toBe(400);
    expect(response.error).toBe('Bad Request');
    expect(response.code).toBeUndefined();
    expect(response.errors).toEqual([NAME_REQUIRED, LOGIN_INVALID, PASSWORD_SHORT, ROLE_UNKNOWN]);
    expect(response.message).toEqual([
      NAME_REQUIRED.message,
      LOGIN_INVALID.message,
      PASSWORD_SHORT.message,
      ROLE_UNKNOWN.message,
    ]);
  });

  it('AC-15: login "a" with password "123" gives two items in that order and no top-level code', () => {
    const response = responseOf(() => parseCreateUser({ ...valid, login: 'a', password: '123' }));

    expect(response.code).toBeUndefined();
    expect(response.errors).toEqual([LOGIN_INVALID, PASSWORD_SHORT]);
  });

  it('AC-15: login "a" alone gives one item and the top-level code LOGIN_INVALID', () => {
    const response = responseOf(() => parseCreateUser({ ...valid, login: 'a' }));

    expect(response.code).toBe('LOGIN_INVALID');
    expect(response.errors).toEqual([LOGIN_INVALID]);
  });

  it('skips the fields that are fine when others fail', () => {
    expect(itemsOf(() => parseCreateUser({ ...valid, name: '', role: 'X' }))).toEqual([NAME_REQUIRED, ROLE_UNKNOWN]);
  });

  it('a non-object body reports all four fields', () => {
    const all = [NAME_REQUIRED, LOGIN_INVALID, PASSWORD_SHORT, ROLE_UNKNOWN];
    expect(itemsOf(() => parseCreateUser(undefined))).toEqual(all);
    expect(itemsOf(() => parseCreateUser(null))).toEqual(all);
  });
});

describe('parseUpdateUser', () => {
  it('returns only provided fields, normalized', () => {
    expect(parseUpdateUser({ name: '  Іван К.  ' })).toEqual({ name: 'Іван К.' });
    expect(parseUpdateUser({ role: 'OWNER' })).toEqual({ role: 'OWNER' });
    expect(parseUpdateUser({ isActive: false })).toEqual({ isActive: false });
    expect(parseUpdateUser({ name: 'Іван', role: 'OWNER', isActive: true })).toEqual({
      name: 'Іван',
      role: 'OWNER',
      isActive: true,
    });
  });

  it('AC-24: ignores login, password and other keys', () => {
    expect(parseUpdateUser({ login: 'hacker', password: 'x', id: 'abc', name: 'Іван' })).toEqual({
      name: 'Іван',
    });
    expect(parseUpdateUser({ login: 'hacker', password: 'x' })).toEqual({});
    expect(parseUpdateUser({})).toEqual({});
  });

  it('validates the name when given', () => {
    expect(messageOf(() => parseUpdateUser({ name: '   ' }))).toEqual(NAME_REQUIRED);
    expect(messageOf(() => parseUpdateUser({ name: 'я'.repeat(51) }))).toEqual(NAME_TOO_LONG);
    expect(parseUpdateUser({ name: 'я'.repeat(50) })).toEqual({ name: 'я'.repeat(50) });
  });

  it('AC-15: reports name and role together, in that order', () => {
    const response = responseOf(() => parseUpdateUser({ name: '  ', role: 'ADMIN' }));

    expect(response.code).toBeUndefined();
    expect(response.errors).toEqual([NAME_REQUIRED, ROLE_UNKNOWN]);
  });

  it('validates the role when given', () => {
    expect(messageOf(() => parseUpdateUser({ role: 'ADMIN' }))).toEqual(ROLE_UNKNOWN);
  });
});
