import type { Dictionary } from './en';
import { errorsUk } from './errors.uk';

export const uk = {
  app: {
    title: 'Магазин косметики',
  },
  errors: errorsUk,
  confirm: {
    confirm: 'Підтвердити',
    cancel: 'Скасувати',
  },
  notify: {
    success: 'Готово',
    error: 'Помилка',
    warning: 'Увага',
  },
  clipboard: {
    copyFailed: 'Не вдалося скопіювати список',
  },
} satisfies Dictionary;
