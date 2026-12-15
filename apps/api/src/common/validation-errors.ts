import { BadRequestException, ValidationPipe, type ValidationError } from '@nestjs/common';
import type { ApiErrorCode, ApiErrorParams } from '@crm/shared';
import { API_ERRORS } from './api-errors.js';

interface ErrorItem {
  code?: ApiErrorCode;
  params?: ApiErrorParams;
  message: string;
}

const itemKey = (item: ErrorItem): string => {
  if (item.code) {
    return `${item.code}|${JSON.stringify(item.params ?? null)}`;
  }
  return `|${item.message}`;
};

const addUnique = (item: ErrorItem, items: ErrorItem[], seen: Set<string>): void => {
  const key = itemKey(item);
  if (!seen.has(key)) {
    seen.add(key);
    items.push(item);
  }
};

/** `path` is the parent of nested fields, e.g. "items.0."; Nest puts it before built-in messages. */
const collectItems = (errors: ValidationError[], path: string, items: ErrorItem[], seen: Set<string>): void => {
  for (const error of errors) {
    for (const [constraint, message] of Object.entries(error.constraints ?? {})) {
      const context = error.contexts?.[constraint] as { code?: ApiErrorCode; params?: ApiErrorParams } | undefined;
      const item: ErrorItem = { message: `${path}${message}` };
      if (context?.code) {
        item.code = context.code;
        item.message = message;
        if (context.params) {
          item.params = context.params;
        }
      }
      addUnique(item, items, seen);
    }
    collectItems(error.children ?? [], `${path}${error.property}.`, items, seen);
  }
};

const itemsToException = (items: ErrorItem[]): BadRequestException => {
  const body: Record<string, unknown> = {
    statusCode: 400,
    error: 'Bad Request',
    message: items.map((item) => item.message),
    errors: items,
  };
  if (items.length === 1 && items[0].code) {
    body.code = items[0].code;
    if (items[0].params) {
      body.params = items[0].params;
    }
  }
  return new BadRequestException(body);
};

export const validationErrorsToException = (errors: ValidationError[]): BadRequestException => {
  const items: ErrorItem[] = [];
  collectItems(errors, '', items, new Set());
  return itemsToException(items);
};

/** For hand-written validation: the message of each item comes from the catalog. */
export const codedErrorsToException = (
  coded: { code: ApiErrorCode; params?: ApiErrorParams }[],
): BadRequestException => {
  const items: ErrorItem[] = [];
  const seen = new Set<string>();
  for (const { code, params } of coded) {
    const item: ErrorItem = { code, message: API_ERRORS[code].message(params ?? {}) };
    if (params) {
      item.params = params;
    }
    addUnique(item, items, seen);
  }
  return itemsToException(items);
};

export const createValidationPipe = (): ValidationPipe =>
  new ValidationPipe({ whitelist: true, transform: true, exceptionFactory: validationErrorsToException });
