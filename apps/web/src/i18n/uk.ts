import type { Dictionary } from './en';
import { errorsUk } from './errors.uk';

export const uk = {
  app: {
    title: 'Магазин косметики',
  },
  errors: errorsUk,
  common: {
    save: 'Зберегти',
    cancel: 'Скасувати',
  },
  nav: {
    pos: 'Каса',
    sales: 'Продажі',
    products: 'Товари',
    receipts: 'Прихід',
    stocktakes: 'Ревізія',
    suppliers: 'Постачальники',
    reports: 'Звіти',
    users: 'Користувачі',
  },
  shell: {
    menu: 'Меню',
    changePassword: 'Змінити пароль',
    logout: 'Вийти',
    passwordChanged: 'Пароль змінено',
    reopen: 'Відкрити знову',
    reloadPage: 'Оновити сторінку',
  },
  login: {
    login: 'Логін',
    password: 'Пароль',
    submit: 'Увійти',
    expired: 'Сесія закінчилась, увійдіть знову',
  },
  changePassword: {
    current: 'Поточний пароль',
    new: 'Новий пароль',
    hint: 'щонайменше 8 символів',
    repeat: 'Повторіть новий пароль',
    tooShort: 'Пароль має бути щонайменше 8 символів',
    mismatch: 'Паролі не збігаються',
  },
  errorFallback: {
    title: 'Щось пішло не так',
    text: 'Ми вже знаємо про це.',
  },
  language: {
    label: 'Мова',
  },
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
  orderList: {
    days_one: '{{count}} день',
    days_few: '{{count}} дні',
    days_many: '{{count}} днів',
    days_other: '{{count}} днів',
    title: 'Запас на {{days}}',
    unit: 'шт',
  },
} satisfies Dictionary;
