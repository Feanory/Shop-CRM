import { errorsEn } from './errors.en';

export const en = {
  app: {
    title: 'Cosmetics store',
  },
  errors: errorsEn,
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
