import { BadRequestException } from '@nestjs/common';
import type { Role } from '@crm/shared';

export interface CreateUserInput {
  name: string;
  login: string;
  password: string;
  role: Role;
  nameKey: string;
}

export interface UpdateUserInput {
  name?: string;
  role?: Role;
  isActive?: boolean;
}

const NAME_REQUIRED = "Вкажіть ім'я";
const NAME_TOO_LONG = "Ім'я: до 50 символів";
const LOGIN_INVALID = 'Логін: 3–32 символи, латиниця, цифри, . _ -';
const PASSWORD_SHORT = 'Пароль має бути щонайменше 8 символів';
const ROLE_UNKNOWN = 'Невідома роль';

const LOGIN_PATTERN = /^[a-z0-9._-]{3,32}$/;

export const normalizeLogin = (login: string): string => login.trim().toLowerCase();

export const nameKey = (name: string): string => name.trim().toLowerCase();

export const isValidLogin = (login: string): boolean => LOGIN_PATTERN.test(login);

const asRecord = (body: unknown): Record<string, unknown> => {
  if (typeof body === 'object' && body !== null) {
    return body as Record<string, unknown>;
  }
  return {};
};

const parseName = (value: unknown): string => {
  const name = typeof value === 'string' ? value.trim() : '';
  if (name === '') {
    throw new BadRequestException(NAME_REQUIRED);
  }
  if (name.length > 50) {
    throw new BadRequestException(NAME_TOO_LONG);
  }
  return name;
};

const parseLogin = (value: unknown): string => {
  const login = typeof value === 'string' ? normalizeLogin(value) : '';
  if (!isValidLogin(login)) {
    throw new BadRequestException(LOGIN_INVALID);
  }
  return login;
};

export const parsePassword = (value: unknown): string => {
  if (typeof value !== 'string' || value.length < 8) {
    throw new BadRequestException(PASSWORD_SHORT);
  }
  return value;
};

const parseRole = (value: unknown): Role => {
  if (value !== 'OWNER' && value !== 'SELLER') {
    throw new BadRequestException(ROLE_UNKNOWN);
  }
  return value;
};

export const parseCreateUser = (body: unknown): CreateUserInput => {
  const data = asRecord(body);
  const name = parseName(data.name);
  const login = parseLogin(data.login);
  const password = parsePassword(data.password);
  const role = parseRole(data.role);
  return { name, login, password, role, nameKey: nameKey(name) };
};

export const parseUpdateUser = (body: unknown): UpdateUserInput => {
  const data = asRecord(body);
  const result: UpdateUserInput = {};
  if (data.name !== undefined) {
    result.name = parseName(data.name);
  }
  if (data.role !== undefined) {
    result.role = parseRole(data.role);
  }
  if (typeof data.isActive === 'boolean') {
    result.isActive = data.isActive;
  }
  return result;
};
