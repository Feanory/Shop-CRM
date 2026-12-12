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

const NAME_REQUIRED = "Вкажіть ім'я";
const NAME_TOO_LONG = "Ім'я: до 50 символів";
const LOGIN_INVALID = 'Логін: 3–32 символи, латиниця, цифри, . _ -';
const PASSWORD_SHORT = 'Пароль має бути щонайменше 8 символів';
const ROLE_UNKNOWN = 'Невідома роль';

const valid = { name: 'Іван', login: 'ivan', password: 'sklad2026', role: 'SELLER' };

const messageOf = (fn: () => unknown): string => {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(BadRequestException);
    return (error as BadRequestException).message;
  }
  throw new Error('did not throw');
};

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
    expect(messageOf(() => parsePassword('1234567'))).toBe(PASSWORD_SHORT);
  });

  it('AC-24: accepts 8 characters and returns it unchanged', () => {
    expect(parsePassword('12345678')).toBe('12345678');
    expect(parsePassword(' 1234567 ')).toBe(' 1234567 ');
  });

  it('rejects non-strings and undefined', () => {
    expect(messageOf(() => parsePassword(undefined))).toBe(PASSWORD_SHORT);
    expect(messageOf(() => parsePassword(12345678))).toBe(PASSWORD_SHORT);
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

  it('AC-24: name of only spaces or missing -> "Вкажіть ім\'я"', () => {
    expect(messageOf(() => parseCreateUser({ ...valid, name: '   ' }))).toBe(NAME_REQUIRED);
    expect(messageOf(() => parseCreateUser({ ...valid, name: '' }))).toBe(NAME_REQUIRED);
    expect(messageOf(() => parseCreateUser({ ...valid, name: undefined }))).toBe(NAME_REQUIRED);
  });

  it('AC-24: name 50 chars ok, 51 chars rejected, measured after trim', () => {
    expect(parseCreateUser({ ...valid, name: 'я'.repeat(50) }).name).toBe('я'.repeat(50));
    expect(parseCreateUser({ ...valid, name: ` ${'я'.repeat(50)} ` }).name).toBe('я'.repeat(50));
    expect(messageOf(() => parseCreateUser({ ...valid, name: 'я'.repeat(51) }))).toBe(NAME_TOO_LONG);
  });

  it('AC-24: login 2 chars rejected, 3 and 32 accepted, 33 rejected', () => {
    expect(messageOf(() => parseCreateUser({ ...valid, login: 'ab' }))).toBe(LOGIN_INVALID);
    expect(parseCreateUser({ ...valid, login: 'abc' }).login).toBe('abc');
    expect(parseCreateUser({ ...valid, login: 'a'.repeat(32) }).login).toBe('a'.repeat(32));
    expect(messageOf(() => parseCreateUser({ ...valid, login: 'a'.repeat(33) }))).toBe(LOGIN_INVALID);
  });

  it('AC-24: login length is measured after trim', () => {
    expect(parseCreateUser({ ...valid, login: ` ${'a'.repeat(32)} ` }).login).toBe('a'.repeat(32));
    expect(messageOf(() => parseCreateUser({ ...valid, login: ' ab ' }))).toBe(LOGIN_INVALID);
  });

  it('AC-24: Cyrillic, spaces inside, or missing login rejected', () => {
    expect(messageOf(() => parseCreateUser({ ...valid, login: 'олена' }))).toBe(LOGIN_INVALID);
    expect(messageOf(() => parseCreateUser({ ...valid, login: 'ol ena' }))).toBe(LOGIN_INVALID);
    expect(messageOf(() => parseCreateUser({ ...valid, login: undefined }))).toBe(LOGIN_INVALID);
  });

  it('AC-24: password 7 rejected, 8 accepted', () => {
    expect(messageOf(() => parseCreateUser({ ...valid, password: '1234567' }))).toBe(PASSWORD_SHORT);
    expect(parseCreateUser({ ...valid, password: '12345678' }).password).toBe('12345678');
  });

  it('rejects unknown or missing role', () => {
    expect(messageOf(() => parseCreateUser({ ...valid, role: 'ADMIN' }))).toBe(ROLE_UNKNOWN);
    expect(messageOf(() => parseCreateUser({ ...valid, role: 'seller' }))).toBe(ROLE_UNKNOWN);
    expect(messageOf(() => parseCreateUser({ ...valid, role: undefined }))).toBe(ROLE_UNKNOWN);
  });

  it('reports the first failing field in order name, login, password, role', () => {
    const allBad = { name: '', login: 'x', password: '1', role: 'X' };
    expect(messageOf(() => parseCreateUser(allBad))).toBe(NAME_REQUIRED);
    expect(messageOf(() => parseCreateUser({ ...allBad, name: 'Іван' }))).toBe(LOGIN_INVALID);
    expect(messageOf(() => parseCreateUser({ ...allBad, name: 'Іван', login: 'ivan' }))).toBe(PASSWORD_SHORT);
    expect(messageOf(() => parseCreateUser({ ...allBad, name: 'Іван', login: 'ivan', password: '12345678' }))).toBe(
      ROLE_UNKNOWN,
    );
  });

  it('rejects a non-object body with a BadRequestException', () => {
    expect(messageOf(() => parseCreateUser(undefined))).toBe(NAME_REQUIRED);
    expect(messageOf(() => parseCreateUser(null))).toBe(NAME_REQUIRED);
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
    expect(messageOf(() => parseUpdateUser({ name: '   ' }))).toBe(NAME_REQUIRED);
    expect(messageOf(() => parseUpdateUser({ name: 'я'.repeat(51) }))).toBe(NAME_TOO_LONG);
    expect(parseUpdateUser({ name: 'я'.repeat(50) })).toEqual({ name: 'я'.repeat(50) });
  });

  it('validates the role when given', () => {
    expect(messageOf(() => parseUpdateUser({ role: 'ADMIN' }))).toBe(ROLE_UNKNOWN);
  });
});
