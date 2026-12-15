import type { ApiErrorCode, ApiErrorParams } from '@crm/shared';
import { ApiError } from '../api/request';
import { i18n } from '../i18n';
import { en } from '../i18n/en';

type ErrorCode = ApiErrorCode | 'NO_CONNECTION';

const isKnownCode = (code: unknown): code is ErrorCode => typeof code === 'string' && Object.hasOwn(en.errors, code);

const translate = (code: ErrorCode, params: ApiErrorParams | undefined) => i18n.t(`errors.${code}`, params ?? {});

const apiErrorMessage = (error: ApiError): string => {
  if (error.items !== undefined && error.items.length > 0) {
    return error.items
      .map((item) => (isKnownCode(item.code) ? translate(item.code, item.params) : item.message))
      .join('; ');
  }
  if (isKnownCode(error.code)) {
    return translate(error.code, error.params);
  }
  const message: unknown = error.message;
  return Array.isArray(message) ? message.join('; ') : error.message;
};

/** Text to show the user for anything thrown in a try/catch, in the current language. */
export const errorMessage = (error: unknown): string => {
  if (error instanceof ApiError) {
    return apiErrorMessage(error);
  }
  return error instanceof Error ? error.message : String(error);
};
