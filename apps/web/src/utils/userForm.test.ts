import type { UserSummary } from '@crm/shared';
import { describe, expect, it } from 'vitest';
import { emptyUserForm, toCreateUser, toUpdateUser, userFormRules, userToFormValues } from './userForm';

const user: UserSummary = {
  id: 2,
  name: 'Іван',
  login: 'ivan',
  role: 'SELLER',
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
};

describe('userForm', () => {
  it('AC-24: requires a name of 1-50 characters after trimming', () => {
    const rules = userFormRules('en');
    expect(rules.name('   ')).toBe('Enter a name');
    expect(rules.name('Іван')).toBeNull();
    expect(rules.name('а'.repeat(50))).toBeNull();
    expect(rules.name('а'.repeat(51))).toBe('Name: up to 50 characters');
  });

  it('AC-24: login is 3-32 latin letters, digits, dot, underscore, dash', () => {
    const rules = userFormRules('en');
    const message = 'Login: 3–32 characters, Latin letters, digits, . _ -';
    expect(rules.login('оля')).toBe(message);
    expect(rules.login('ab')).toBe(message);
    expect(rules.login('a'.repeat(33))).toBe(message);
    expect(rules.login('admin@shop')).toBe(message);
    expect(rules.login('ivan')).toBeNull();
    expect(rules.login('i.v_a-n1')).toBeNull();
  });

  it('AC-23: login check ignores case and edge spaces, like the server', () => {
    expect(userFormRules('en').login(' IVAN ')).toBeNull();
  });

  it('AC-24: password needs at least 8 characters', () => {
    const rules = userFormRules('en');
    expect(rules.password('kasa123')).toBe('Password must be at least 8 characters');
    expect(rules.password('')).toBe('Password must be at least 8 characters');
    expect(rules.password('sklad2026')).toBeNull();
  });

  it('AC-15: gives the same texts as the API errors in Ukrainian for the uk language', () => {
    const rules = userFormRules('uk');
    expect(rules.name('   ')).toBe("Вкажіть ім'я");
    expect(rules.name('а'.repeat(51))).toBe("Ім'я: до 50 символів");
    expect(rules.login('a')).toBe('Логін: 3–32 символи, латиниця, цифри, . _ -');
    expect(rules.password('kasa123')).toBe('Пароль має бути щонайменше 8 символів');
    expect(rules.login('ivan')).toBeNull();
  });

  it('AC-15: the English login text for "a" is the API text', () => {
    expect(userFormRules('en').login('a')).toBe('Login: 3–32 characters, Latin letters, digits, . _ -');
  });

  it('starts with an empty seller form', () => {
    expect(emptyUserForm).toEqual({ name: '', login: '', password: '', role: 'SELLER' });
  });

  it('AC-24a: turns a user into form values (password stays empty)', () => {
    expect(userToFormValues(user)).toEqual({ name: 'Іван', login: 'ivan', password: '', role: 'SELLER' });
  });

  it('AC-22: builds the create body with a trimmed name and a lower-case login', () => {
    expect(toCreateUser({ name: ' Іван ', login: ' IVAN ', password: 'sklad2026', role: 'SELLER' })).toEqual({
      name: 'Іван',
      login: 'ivan',
      password: 'sklad2026',
      role: 'SELLER',
    });
  });

  it('AC-24a: builds the update body with only name and role', () => {
    expect(toUpdateUser({ name: ' Іван К. ', login: 'ivan', password: '', role: 'OWNER' })).toEqual({
      name: 'Іван К.',
      role: 'OWNER',
    });
  });
});
