import type { ApiErrorCode, Role } from '@crm/shared';
import { codedErrorsToException } from '../common/validation-errors.js';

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

/** A field either parses to a value or fails with one catalog code. */
type Parsed<T> = { value: T } | { code: ApiErrorCode };

const LOGIN_PATTERN = /^[a-z0-9._-]{3,32}$/;

export const normalizeLogin = (login: string): string => login.trim().toLowerCase();

export const nameKey = (name: string): string => name.trim().toLowerCase();

export const isValidLogin = (login: string): boolean => LOGIN_PATTERN.test(login);

const asRecord = (body: unknown): Record<string, unknown> => {
  if (typeof body === 'object' && body !== null) {
    return Object.fromEntries(Object.entries(body));
  }
  return {};
};

const checkName = (value: unknown): Parsed<string> => {
  const name = typeof value === 'string' ? value.trim() : '';
  if (name === '') {
    return { code: 'NAME_REQUIRED' };
  }
  if (name.length > 50) {
    return { code: 'NAME_TOO_LONG' };
  }
  return { value: name };
};

const checkLogin = (value: unknown): Parsed<string> => {
  const login = typeof value === 'string' ? normalizeLogin(value) : '';
  if (!isValidLogin(login)) {
    return { code: 'LOGIN_INVALID' };
  }
  return { value: login };
};

const checkPassword = (value: unknown): Parsed<string> => {
  if (typeof value !== 'string' || value.length < 8) {
    return { code: 'PASSWORD_TOO_SHORT' };
  }
  return { value };
};

const checkRole = (value: unknown): Parsed<Role> => {
  if (value !== 'OWNER' && value !== 'SELLER') {
    return { code: 'ROLE_UNKNOWN' };
  }
  return { value };
};

/** Collects the code of a failed field so that all problems are reported together. */
const collect = <T>(parsed: Parsed<T>, problems: { code: ApiErrorCode }[]): T | undefined => {
  if ('code' in parsed) {
    problems.push({ code: parsed.code });
    return undefined;
  }
  return parsed.value;
};

export const parsePassword = (value: unknown): string => {
  const problems: { code: ApiErrorCode }[] = [];
  const password = collect(checkPassword(value), problems);
  if (password === undefined) {
    throw codedErrorsToException(problems);
  }
  return password;
};

export const parseCreateUser = (body: unknown): CreateUserInput => {
  const data = asRecord(body);
  const problems: { code: ApiErrorCode }[] = [];
  const name = collect(checkName(data.name), problems);
  const login = collect(checkLogin(data.login), problems);
  const password = collect(checkPassword(data.password), problems);
  const role = collect(checkRole(data.role), problems);
  if (name === undefined || login === undefined || password === undefined || role === undefined) {
    throw codedErrorsToException(problems);
  }
  return { name, login, password, role, nameKey: nameKey(name) };
};

export const parseUpdateUser = (body: unknown): UpdateUserInput => {
  const data = asRecord(body);
  const problems: { code: ApiErrorCode }[] = [];
  const result: UpdateUserInput = {};
  if (data.name !== undefined) {
    result.name = collect(checkName(data.name), problems);
  }
  if (data.role !== undefined) {
    result.role = collect(checkRole(data.role), problems);
  }
  if (typeof data.isActive === 'boolean') {
    result.isActive = data.isActive;
  }
  if (problems.length > 0) {
    throw codedErrorsToException(problems);
  }
  return result;
};
