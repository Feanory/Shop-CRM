import type { ApiErrorCode } from '@crm/shared';
import { codedErrorsToException } from '../common/validation-errors.js';

const MAX_COMMENT_LENGTH = 500;

export interface ValidatedReturnRequest {
  items: { saleItemId: number; quantity: number }[];
  comment: string | null;
}

type Problem = { code: ApiErrorCode };

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null;
};

const collectItems = (rawItems: unknown[], problems: Problem[]): { saleItemId: number; quantity: number }[] => {
  const items: { saleItemId: number; quantity: number }[] = [];
  for (const rawItem of rawItems) {
    const record = isRecord(rawItem) ? rawItem : {};
    const { saleItemId, quantity } = record;
    if (typeof saleItemId !== 'number' || !Number.isInteger(saleItemId)) {
      problems.push({ code: 'RETURN_ITEM_NOT_FROM_SALE' });
    }
    if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1) {
      problems.push({ code: 'RETURN_BAD_QUANTITY' });
    }
    if (typeof saleItemId === 'number' && typeof quantity === 'number') {
      items.push({ saleItemId, quantity });
    }
  }
  return items;
};

const hasDuplicates = (items: { saleItemId: number }[]): boolean => {
  const seenIds = new Set<number>();
  for (const item of items) {
    if (seenIds.has(item.saleItemId)) {
      return true;
    }
    seenIds.add(item.saleItemId);
  }
  return false;
};

/** Returns the trimmed comment, null when empty, or undefined when it is invalid. */
const parseComment = (rawComment: unknown): string | null | undefined => {
  if (rawComment === undefined || rawComment === null) {
    return null;
  }
  if (typeof rawComment !== 'string') {
    return undefined;
  }
  const trimmed = rawComment.trim();
  if (trimmed.length > MAX_COMMENT_LENGTH) {
    return undefined;
  }
  if (trimmed.length === 0) {
    return null;
  }
  return trimmed;
};

export const validateReturnRequest = (body: unknown): ValidatedReturnRequest => {
  const bodyRecord = isRecord(body) ? body : {};
  const rawItems = bodyRecord.items;
  const problems: Problem[] = [];
  let items: { saleItemId: number; quantity: number }[] = [];

  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    problems.push({ code: 'RETURN_NO_ITEMS' });
  } else {
    items = collectItems(rawItems, problems);
    if (hasDuplicates(items)) {
      problems.push({ code: 'RETURN_DUPLICATE_ITEM' });
    }
  }

  const comment = parseComment(bodyRecord.comment);
  if (comment === undefined) {
    problems.push({ code: 'RETURN_COMMENT_TOO_LONG' });
  }

  if (problems.length > 0 || comment === undefined) {
    throw codedErrorsToException(problems);
  }
  return { items, comment };
};
