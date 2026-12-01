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
    expect(userFormRules.name('   ')).toBe("Вкажіть ім'я");
    expect(userFormRules.name('Іван')).toBeNull();
    expect(userFormRules.name('а'.repeat(50))).toBeNull();
    expect(userFormRules.name('а'.repeat(51))).toBe("Ім'я: до 50 символів");
  });

  it('AC-24: login is 3-32 latin letters, digits, dot, underscore, dash', () => {
    const message = 'Логін: 3–32 символи, латиниця, цифри, . _ -';
    expect(userFormRules.login('оля')).toBe(message);
    expect(userFormRules.login('ab')).toBe(message);
    expect(userFormRules.login('a'.repeat(33))).toBe(message);
    expect(userFormRules.login('admin@shop')).toBe(message);
    expect(userFormRules.login('ivan')).toBeNull();
    expect(userFormRules.login('i.v_a-n1')).toBeNull();
  });

  it('AC-23: login check ignores case and edge spaces, like the server', () => {
    expect(userFormRules.login(' IVAN ')).toBeNull();
  });

  it('AC-24: password needs at least 8 characters', () => {
    expect(userFormRules.password('kasa123')).toBe('Пароль має бути щонайменше 8 символів');
    expect(userFormRules.password('')).toBe('Пароль має бути щонайменше 8 символів');
    expect(userFormRules.password('sklad2026')).toBeNull();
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
