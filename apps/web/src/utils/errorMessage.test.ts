import { describe, expect, it } from 'vitest';
import apiErrorsSource from '../../../../packages/shared/src/api-errors.ts?raw';
import { ApiError } from '../api/request';
import { i18n } from '../i18n';
import { en } from '../i18n/en';
import { uk } from '../i18n/uk';
import { errorMessage } from './errorMessage';

type ErrorFields = Pick<ApiError, 'code' | 'params' | 'items'>;

const apiError = (message: string, status: number, fields: Partial<ErrorFields> = {}) =>
  Object.assign(new ApiError(message, status), fields);

const errorCodes = (): string[] => {
  const union = apiErrorsSource.slice(
    apiErrorsSource.indexOf('export type ApiErrorCode'),
    apiErrorsSource.indexOf(';'),
  );
  return [...union.matchAll(/'([A-Z_]+)'/g)].map((match) => match[1]);
};

const errorsOf = (dictionary: unknown) => (dictionary as { errors?: Record<string, string> }).errors ?? {};

describe('errorMessage', () => {
  it('returns the message of an Error', () => {
    expect(errorMessage(new Error('Not found'))).toBe('Not found');
  });

  it('converts anything else to a string', () => {
    expect(errorMessage('timeout')).toBe('timeout');
    expect(errorMessage(404)).toBe('404');
  });

  it('returns the message of an ApiError without a code', () => {
    expect(errorMessage(apiError('HTTP 500', 500))).toBe('HTTP 500');
  });
});

describe('errorMessage: coded errors', () => {
  it('AC-13: shows the English text in English and the Ukrainian text in Ukrainian', async () => {
    const error = apiError('Choose a supplier', 400, { code: 'SUPPLIER_REQUIRED' });

    expect(errorMessage(error)).toBe('Choose a supplier');
    await i18n.changeLanguage('uk');
    expect(errorMessage(error)).toBe('Виберіть постачальника');
  });

  it('AC-14: fills the params into the text in both languages', async () => {
    const error = apiError('Sale #999 not found', 404, { code: 'SALE_NOT_FOUND', params: { id: 999 } });

    expect(errorMessage(error)).toBe('Sale #999 not found');
    await i18n.changeLanguage('uk');
    expect(errorMessage(error)).toBe('Чек №999 не знайдено');
  });

  it('AC-14: params with several values and quotes are not escaped', async () => {
    const error = apiError('x', 409, {
      code: 'RETURN_QUANTITY_TOO_HIGH',
      params: { available: 2, name: 'Soap "Rose" & Co' },
    });

    expect(errorMessage(error)).toBe('You can return at most 2 pcs of "Soap "Rose" & Co"');
    await i18n.changeLanguage('uk');
    expect(errorMessage(error)).toBe('Можна повернути не більше 2 шт. товару "Soap "Rose" & Co"');
  });

  it('AC-14: Ukrainian texts copied from the API source', async () => {
    await i18n.changeLanguage('uk');

    const cases: [ApiError, string][] = [
      [apiError('x', 400, { code: 'CREDENTIALS_REQUIRED' }), 'Вкажіть логін і пароль'],
      [apiError('x', 401, { code: 'INVALID_CREDENTIALS' }), 'Невірний логін або пароль'],
      [apiError('x', 400, { code: 'LOGIN_INVALID' }), 'Логін: 3–32 символи, латиниця, цифри, . _ -'],
      [apiError('x', 400, { code: 'PASSWORD_TOO_SHORT' }), 'Пароль має бути щонайменше 8 символів'],
      [apiError('x', 400, { code: 'PRODUCT_ARCHIVED', params: { name: 'Мило' } }), 'Товар «Мило» в архіві'],
      [
        apiError('x', 409, { code: 'RETURN_ALREADY_FULL', params: { name: 'Мило' } }),
        'Товар "Мило" уже повернено повністю',
      ],
      [
        apiError('x', 400, { code: 'STOCKTAKE_ALREADY_ACTIVE', params: { id: 5 } }),
        'Ревізію №5 вже розпочато. Завершіть або видаліть її.',
      ],
      [apiError('x', 503, { code: 'AI_OVERLOADED' }), 'Gemini зараз перевантажений, спробуйте за хвилину'],
      [apiError('x', 422, { code: 'NO_LINES_FOUND' }), 'Не вдалося знайти товари на зображеннях'],
      [apiError('x', 400, { code: 'NOT_ENOUGH_STOCK', params: { stock: 3 } }), 'Недостатньо товару: залишок 3'],
      [apiError('x', 400, { code: 'DISCOUNT_EXCEEDS_SUBTOTAL' }), 'Знижка більша за суму чека'],
      [
        apiError('x', 404, { code: 'BARCODE_NOT_FOUND', params: { barcode: '123' } }),
        'Товар зі штрихкодом 123 не знайдено',
      ],
    ];
    for (const [error, text] of cases) {
      expect(errorMessage(error)).toBe(text);
    }
  });

  it('AC-14: English texts of the catalog', () => {
    expect(errorMessage(apiError('x', 400, { code: 'NOT_ENOUGH_STOCK', params: { stock: 3 } }))).toBe(
      'Not enough stock: 3 left',
    );
    expect(errorMessage(apiError('x', 400, { code: 'PRODUCT_ARCHIVED', params: { name: 'Soap' } }))).toBe(
      'Product "Soap" is archived',
    );
    expect(errorMessage(apiError('x', 400, { code: 'STOCKTAKE_ALREADY_ACTIVE', params: { id: 5 } }))).toBe(
      'Stocktake #5 is already in progress. Finish or delete it first',
    );
  });
});

describe('errorMessage: validation items', () => {
  const items = [
    { code: 'LOGIN_INVALID' as const, message: 'Login: 3–32 characters, Latin letters, digits, . _ -' },
    { code: 'PASSWORD_TOO_SHORT' as const, message: 'Password must be at least 8 characters' },
  ];

  it('AC-15: joins the translated items with "; " in both languages', async () => {
    const error = apiError('ignored', 400, { items });

    expect(errorMessage(error)).toBe(
      'Login: 3–32 characters, Latin letters, digits, . _ -; Password must be at least 8 characters',
    );
    await i18n.changeLanguage('uk');
    expect(errorMessage(error)).toBe(
      'Логін: 3–32 символи, латиниця, цифри, . _ -; Пароль має бути щонайменше 8 символів',
    );
  });

  it('AC-15: a single coded item is translated', async () => {
    const error = apiError('x', 400, { items: [items[0]] });

    await i18n.changeLanguage('uk');
    expect(errorMessage(error)).toBe('Логін: 3–32 символи, латиниця, цифри, . _ -');
  });

  it('AC-15: mixed coded and uncoded items keep the API order; uncoded stay English', async () => {
    const error = apiError('x', 400, {
      items: [
        { message: 'price must not be less than 0' },
        { code: 'PASSWORD_TOO_SHORT', message: 'Password must be at least 8 characters' },
        { message: 'sku should not be empty' },
      ],
    });

    expect(errorMessage(error)).toBe(
      'price must not be less than 0; Password must be at least 8 characters; sku should not be empty',
    );
    await i18n.changeLanguage('uk');
    expect(errorMessage(error)).toBe(
      'price must not be less than 0; Пароль має бути щонайменше 8 символів; sku should not be empty',
    );
  });

  it('AC-15: items with params are translated with their params', async () => {
    const error = apiError('x', 400, {
      items: [{ code: 'SALE_NOT_FOUND', params: { id: 7 }, message: 'Sale #7 not found' }],
    });

    await i18n.changeLanguage('uk');
    expect(errorMessage(error)).toBe('Чек №7 не знайдено');
  });

  it('AC-17: an item with an unknown code shows its English message in both languages', async () => {
    const error = apiError('x', 400, {
      items: [
        { code: 'SOMETHING_NEW' as never, message: 'Something new' },
        { code: 'PASSWORD_TOO_SHORT', message: 'Password must be at least 8 characters' },
      ],
    });

    await i18n.changeLanguage('uk');
    expect(errorMessage(error)).toBe('Something new; Пароль має бути щонайменше 8 символів');
  });
});

describe('errorMessage: uncoded and unknown', () => {
  it('AC-16: an array message without codes is shown in English, joined by "; ", in both languages', async () => {
    const error = apiError('price must not be less than 0; sku should not be empty', 400);
    Object.assign(error, { message: ['price must not be less than 0', 'sku should not be empty'] });

    expect(errorMessage(error)).toBe('price must not be less than 0; sku should not be empty');
    await i18n.changeLanguage('uk');
    expect(errorMessage(error)).toBe('price must not be less than 0; sku should not be empty');
  });

  it('AC-17: an unknown code shows the API message in both languages', async () => {
    const error = apiError('Something new happened', 409, { code: 'SOMETHING_NEW' as never });

    expect(errorMessage(error)).toBe('Something new happened');
    await i18n.changeLanguage('uk');
    expect(errorMessage(error)).toBe('Something new happened');
  });

  it('AC-18: NO_CONNECTION is "No connection to the server" / "Немає зв\'язку з сервером"', async () => {
    const error = apiError('Failed to fetch', 0, { code: 'NO_CONNECTION' });

    expect(errorMessage(error)).toBe('No connection to the server');
    await i18n.changeLanguage('uk');
    expect(errorMessage(error)).toBe("Немає зв'язку з сервером");
  });
});

describe('errors dictionary', () => {
  it('has a non-empty English and Ukrainian text for every ApiErrorCode and NO_CONNECTION', () => {
    const codes = [...errorCodes(), 'NO_CONNECTION'];

    expect(codes.length).toBeGreaterThan(60);
    for (const code of codes) {
      expect(errorsOf(en)[code], `en ${code}`).toEqual(expect.any(String));
      expect(errorsOf(en)[code].trim(), `en ${code}`).not.toBe('');
      expect(errorsOf(uk)[code], `uk ${code}`).toEqual(expect.any(String));
      expect(errorsOf(uk)[code].trim(), `uk ${code}`).not.toBe('');
    }
  });

  it('has no text for a code that is not in ApiErrorCode', () => {
    const allowed = new Set([...errorCodes(), 'NO_CONNECTION']);

    expect(Object.keys(errorsOf(en)).filter((code) => !allowed.has(code))).toEqual([]);
  });

  it('uses the same {{params}} placeholders in both languages', () => {
    const placeholders = (text: string) => [...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((match) => match[1]).sort();

    for (const code of errorCodes()) {
      expect(placeholders(errorsOf(uk)[code] ?? ''), code).toEqual(placeholders(errorsOf(en)[code] ?? ''));
    }
  });
});
