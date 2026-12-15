import { errorsEn } from './errors.en';

export const en = {
  app: {
    title: 'Cosmetics store',
  },
  errors: errorsEn,
  common: {
    save: 'Save',
    cancel: 'Cancel',
  },
  nav: {
    pos: 'Till',
    sales: 'Sales',
    products: 'Products',
    receipts: 'Receipts',
    stocktakes: 'Stocktakes',
    suppliers: 'Suppliers',
    reports: 'Reports',
    users: 'Users',
  },
  shell: {
    menu: 'Menu',
    changePassword: 'Change password',
    logout: 'Log out',
    passwordChanged: 'Password changed',
    reopen: 'Reopen',
    reloadPage: 'Reload page',
  },
  login: {
    login: 'Login',
    password: 'Password',
    submit: 'Sign in',
    expired: 'Session expired, please sign in again',
  },
  changePassword: {
    current: 'Current password',
    new: 'New password',
    hint: 'at least 8 characters',
    repeat: 'Repeat new password',
    tooShort: 'Password must be at least 8 characters',
    mismatch: 'Passwords do not match',
  },
  errorFallback: {
    title: 'Something went wrong',
    text: 'We already know about it.',
  },
  language: {
    label: 'Language',
  },
  confirm: {
    confirm: 'Confirm',
    cancel: 'Cancel',
  },
  notify: {
    success: 'Done',
    error: 'Error',
    warning: 'Warning',
  },
  clipboard: {
    copyFailed: 'Could not copy the list',
  },
};

type Strings<T> = { [K in keyof T]: T[K] extends string ? string : Strings<T[K]> };

export type Dictionary = Strings<typeof en>;
