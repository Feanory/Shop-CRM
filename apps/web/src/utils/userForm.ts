import type { CreateUserRequest, Role, UpdateUserRequest, UserSummary } from '@crm/shared';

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
export const userFormRules = {
  name: (value: string) => {
    const name = value.trim();
    if (!name) {
      return "Вкажіть ім'я";
    }
    if (name.length > 50) {
      return "Ім'я: до 50 символів";
    }
    return null;
  },
  login: (value: string) => {
    if (!LOGIN_PATTERN.test(value.trim().toLowerCase())) {
      return 'Логін: 3–32 символи, латиниця, цифри, . _ -';
    }
    return null;
  },
  password: (value: string) => {
    if (value.length < 8) {
      return 'Пароль має бути щонайменше 8 символів';
    }
    return null;
  },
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
