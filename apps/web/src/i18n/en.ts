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
  orderList: {
    days_one: '{{count}} day',
    days_other: '{{count}} days',
    title: 'Stock for {{days}}',
    unit: 'pcs',
  },
  recognition: {
    note: 'Recognised: rate {{rate}}, delivery ${{delivery}}',
  },
  warnings: {
    SUBTOTAL_MISMATCH:
      'Line total ${{linesSum}} does not match the invoice subtotal ${{subtotal}}. A screenshot may be missing',
    DELIVERY_NOT_DISTRIBUTED: 'Delivery ${{delivery}} is not distributed: no lines with a sum',
    EXTRAS_TAX: 'The invoice has tax ${{tax}}. It is not included in the purchase price',
    EXTRAS_DISCOUNT: 'The invoice has an order discount ${{orderDiscount}}. It is not included in the purchase price',
    EXTRAS_BOTH:
      'The invoice has tax ${{tax}} and an order discount ${{orderDiscount}}. They are not included in the purchase price',
  },
};

/**
 * What the uk dictionary must contain: the same keys as en, and for every plural base that en has
 * as `<base>_other` also `<base>_few` and `<base>_many` (Ukrainian has four plural forms).
 * All other keys must match exactly: a missing or an extra key fails typecheck.
 */
type WithUkPlurals<Key> = Key extends `${infer Base}_other` ? Key | `${Base}_few` | `${Base}_many` : Key;

type UkStrings<T> = {
  [K in WithUkPlurals<keyof T>]: K extends keyof T ? (T[K] extends string ? string : UkStrings<T[K]>) : string;
};

export type Dictionary = UkStrings<typeof en>;
