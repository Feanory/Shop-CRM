import { BadRequestException, ValidationPipe, type ValidationError } from '@nestjs/common';
import type { ApiErrorCode, ApiErrorParams } from '@crm/shared';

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
      const key = itemKey(item);
      if (!seen.has(key)) {
        seen.add(key);
        items.push(item);
      }
    }
    collectItems(error.children ?? [], `${path}${error.property}.`, items, seen);
  }
};

export const validationErrorsToException = (errors: ValidationError[]): BadRequestException => {
  const items: ErrorItem[] = [];
  collectItems(errors, '', items, new Set());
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

export const createValidationPipe = (): ValidationPipe =>
  new ValidationPipe({ whitelist: true, transform: true, exceptionFactory: validationErrorsToException });
