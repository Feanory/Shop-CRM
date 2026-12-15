import type { CreateUserRequest, Language, Role, UpdateUserRequest, UserSummary } from '@crm/shared';
import { i18n } from '../i18n';

/** Values of the user form while the user is typing. */
export interface UserFormValues {
  name: string;
  login: string;
  password: string;
  role: Role;
}

export const emptyUserForm: UserFormValues = { name: '', login: '', password: '', role: 'SELLER' };

const LOGIN_PATTERN = /^[a-z0-9._-]{3,32}$/;

/** Validation rules for useForm: each returns an error text, or null when the value is fine. */
export const userFormRules = (language: Language) => {
  const t = i18n.getFixedT(language);
  return {
    name: (value: string) => {
      const name = value.trim();
      if (!name) {
        return t('errors.NAME_REQUIRED');
      }
      if (name.length > 50) {
        return t('errors.NAME_TOO_LONG');
      }
      return null;
    },
    login: (value: string) => {
      if (!LOGIN_PATTERN.test(value.trim().toLowerCase())) {
        return t('errors.LOGIN_INVALID');
      }
      return null;
    },
    password: (value: string) => {
      if (value.length < 8) {
        return t('errors.PASSWORD_TOO_SHORT');
      }
      return null;
    },
  };
};

export const userToFormValues = (user: UserSummary): UserFormValues => ({
  name: user.name,
  login: user.login,
  password: '',
  role: user.role,
});

export const toCreateUser = (values: UserFormValues): CreateUserRequest => ({
  name: values.name.trim(),
  login: values.login.trim().toLowerCase(),
  password: values.password,
  role: values.role,
});

export const toUpdateUser = (values: UserFormValues): UpdateUserRequest => ({
  name: values.name.trim(),
  role: values.role,
});
