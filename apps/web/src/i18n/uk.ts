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
  questions: {
    hint: 'Питання і дані про продажі та залишки обробляє Google Gemini. Не пишіть сюди імена й телефони клієнтів. AI може помилятися.',
    ready: {
      order: 'Що замовити?',
      slow: 'Що погано продається?',
      week: 'Як пройшов тиждень?',
    },
    full: {
      slow: 'Які товари не продавалися останні 60 днів і скільки їх на складі?',
      week: 'Як пройшли останні 7 днів порівняно з попередніми 7?',
    },
    placeholder: 'Запитайте про продажі, залишки або замовлення',
    label: 'Питання',
    ask: 'Запитати',
    reset: 'Почати спочатку',
    waiting: 'Чекаємо відповідь',
    copied: 'Список скопійовано',
    markerText: 'Показано список замовлення: запас на {{days}}',
    markerBrand: 'бренд',
  },
  paymentMethod: {
    CASH: 'Готівка',
    CARD: 'Картка',
  },
  pos: {
    title: 'Каса',
    scanPlaceholder: 'Скануйте штрихкод або введіть вручну',
    saleDone: 'Чек №{{id}} на {{total}}, {{status}}',
    picker: {
      label: 'Пошук товару',
      placeholder: 'Або знайдіть за назвою чи артикулом',
      nothingFound: 'Нічого не знайдено',
      inStock: 'залишок {{stock}}',
    },
    cart: {
      empty: 'Кошик порожній. Відскануйте або знайдіть товар.',
      product: 'Товар',
      price: 'Ціна',
      quantity: 'К-сть',
      discount: 'Знижка',
      total: 'Сума',
      inStock: 'на складі {{stock}}',
      less: 'Менше',
      more: 'Більше',
    },
    checkout: {
      phone: "Телефон клієнта (необов'язково)",
      subtotal: 'Сума: {{sum}}',
      discount: 'Знижка: −{{sum}}',
      total: 'Разом: {{sum}}',
      discountTooBig: 'Знижка більша за суму',
    },
    discount: {
      type: 'Тип знижки',
      amountMode: 'грн',
      label: 'Знижка',
      onProduct: 'Знижка на {{name}}',
      onTheProduct: 'Знижка на товар',
    },
  },
  recognition: {
    note: 'Розпізнано: курс {{rate}}, доставка ${{delivery}}',
  },
  warnings: {
    SUBTOTAL_MISMATCH:
      'Сума рядків ${{linesSum}} не збігається з підсумком накладної ${{subtotal}}. Можливо, якийсь скріншот пропущено',
    DELIVERY_NOT_DISTRIBUTED: 'Доставку ${{delivery}} не розподілено: немає рядків із сумою',
    EXTRAS_TAX: 'У накладній є податок ${{tax}}. У ціну закупівлі вони не враховані',
    EXTRAS_DISCOUNT: 'У накладній є знижка на замовлення ${{orderDiscount}}. У ціну закупівлі вони не враховані',
    EXTRAS_BOTH:
      'У накладній є податок ${{tax}} і знижка на замовлення ${{orderDiscount}}. У ціну закупівлі вони не враховані',
  },
} satisfies Dictionary;
