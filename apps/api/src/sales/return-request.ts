import { BadRequestException } from '@nestjs/common';

const NO_ITEMS_MESSAGE = 'Виберіть хоча б одну позицію';
const BAD_QUANTITY_MESSAGE = 'Кількість має бути цілим числом від 1';
const DUPLICATE_ITEM_MESSAGE = 'Позиція повторюється';
const BAD_COMMENT_MESSAGE = 'Коментар — до 500 символів';
const NOT_FROM_SALE_MESSAGE = 'Позиція не з цього чека';

const MAX_COMMENT_LENGTH = 500;

export interface ValidatedReturnRequest {
  items: { saleItemId: number; quantity: number }[];
  comment: string | null;
}

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null;
};

const parseComment = (rawComment: unknown): string | null => {
  if (rawComment === undefined || rawComment === null) {
    return null;
  }
  if (typeof rawComment !== 'string') {
    throw new BadRequestException(BAD_COMMENT_MESSAGE);
  }
  const trimmed = rawComment.trim();
  if (trimmed.length > MAX_COMMENT_LENGTH) {
    throw new BadRequestException(BAD_COMMENT_MESSAGE);
  }
  if (trimmed.length === 0) {
    return null;
  }
  return trimmed;
};

export const validateReturnRequest = (body: unknown): ValidatedReturnRequest => {
  const bodyRecord = isRecord(body) ? body : {};
  const rawItems = bodyRecord.items;
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new BadRequestException(NO_ITEMS_MESSAGE);
  }

  const items: { saleItemId: number; quantity: number }[] = [];
  for (const rawItem of rawItems) {
    const record = isRecord(rawItem) ? rawItem : {};
    const { saleItemId, quantity } = record;
    if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1) {
      throw new BadRequestException(BAD_QUANTITY_MESSAGE);
    }
    if (typeof saleItemId !== 'number' || !Number.isInteger(saleItemId)) {
      throw new BadRequestException(NOT_FROM_SALE_MESSAGE);
    }
    items.push({ saleItemId, quantity });
  }

  const seenIds = new Set<number>();
  for (const item of items) {
    if (seenIds.has(item.saleItemId)) {
      throw new BadRequestException(DUPLICATE_ITEM_MESSAGE);
    }
    seenIds.add(item.saleItemId);
  }

  return { items, comment: parseComment(bodyRecord.comment) };
};
