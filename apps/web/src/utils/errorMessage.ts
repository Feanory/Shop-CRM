import type { ApiErrorParams } from '@crm/shared';
import { ApiError } from '../api/request';
import { i18n } from '../i18n';
import { en } from '../i18n/en';
import type { ErrorTextCode } from '../i18n/errors.en';

const isKnownCode = (code: unknown): code is ErrorTextCode =>
  typeof code === 'string' && Object.hasOwn(en.errors, code);

const translate = (code: ErrorTextCode, params: ApiErrorParams | undefined) => i18n.t(`errors.${code}`, params ?? {});

/** Built-in validation texts ("sku must be a string") mean nothing to the staff, so one general text replaces them. */
const itemMessage = (item: NonNullable<ApiError['items']>[number]): string => {
  if (isKnownCode(item.code)) {
    return translate(item.code, item.params);
  }
  return item.code ? item.message : i18n.t('errors.INVALID_DATA');
};

const apiErrorMessage = (error: ApiError): string => {
  if (error.items !== undefined && error.items.length > 0) {
    return [...new Set(error.items.map(itemMessage))].join('; ');
  }
  if (isKnownCode(error.code)) {
    return translate(error.code, error.params);
  }
  // A code this version does not know yet still comes with a readable text from the API.
  if (error.code) {
    return error.message;
  }
  return i18n.t(error.status === 400 ? 'errors.INVALID_DATA' : 'errors.UNEXPECTED');
};

/** Text to show the user for anything thrown in a try/catch, in the current language. */
export const errorMessage = (error: unknown): string => {
  if (error instanceof ApiError) {
    return apiErrorMessage(error);
  }
  return error instanceof Error ? error.message : String(error);
};
