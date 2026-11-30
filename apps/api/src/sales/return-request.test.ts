import { describe, it, expect } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { validateReturnRequest } from './return-request.js';

const NO_ITEMS = 'Виберіть хоча б одну позицію';
const BAD_QTY = 'Кількість має бути цілим числом від 1';
const DUPLICATE = 'Позиція повторюється';
const BAD_COMMENT = 'Коментар — до 500 символів';
const NOT_FROM_SALE = 'Позиція не з цього чека';

const catchError = (body: unknown): BadRequestException => {
  try {
    validateReturnRequest(body);
  } catch (error) {
    return error as BadRequestException;
  }
  throw new Error('validateReturnRequest did not throw');
};

const expectMessage = (body: unknown, message: string) => {
  const error = catchError(body);
  expect(error).toBeInstanceOf(BadRequestException);
  const response = error.getResponse() as { message: unknown };
  expect(typeof response.message).toBe('string');
  expect(Array.isArray(response.message)).toBe(false);
  expect(response.message).toBe(message);
};

const item = (saleItemId: unknown = 1, quantity: unknown = 1) => ({ saleItemId, quantity });

describe('validateReturnRequest', () => {
  describe('step 1: items', () => {
    it('AC-11: rejects a body without items', () => {
      expectMessage({}, NO_ITEMS);
    });

    it('AC-11: rejects an empty items array', () => {
      expectMessage({ items: [] }, NO_ITEMS);
    });

    it('AC-11: rejects items that is not an array', () => {
      expectMessage({ items: 'x' }, NO_ITEMS);
      expectMessage({ items: { saleItemId: 1, quantity: 1 } }, NO_ITEMS);
    });

    it('AC-11: rejects a null or non-object body', () => {
      expectMessage(null, NO_ITEMS);
      expectMessage(undefined, NO_ITEMS);
      expectMessage('x', NO_ITEMS);
    });
  });

  describe('step 2: quantity', () => {
    it.each([
      ['0', 0],
      ['-1', -1],
      ['0.5', 0.5],
      ['"2"', '2'],
      ['null', null],
      ['NaN', Number.NaN],
    ])('AC-12: rejects quantity %s', (_label, quantity) => {
      expectMessage({ items: [item(1, quantity)] }, BAD_QTY);
    });

    it('AC-12: rejects a missing quantity key', () => {
      expectMessage({ items: [{ saleItemId: 1 }] }, BAD_QTY);
    });

    it('AC-12: rejects when only one of several quantities is bad', () => {
      expectMessage({ items: [item(1, 1), item(2, 0)] }, BAD_QTY);
    });
  });

  describe('step 3: duplicates', () => {
    it('AC-12: rejects the same saleItemId twice', () => {
      expectMessage({ items: [item(5, 1), item(5, 2)] }, DUPLICATE);
    });
  });

  describe('step 4: comment', () => {
    it('AC-18: rejects a comment longer than 500 characters', () => {
      expectMessage({ items: [item()], comment: 'a'.repeat(501) }, BAD_COMMENT);
    });

    it('AC-18: rejects a comment that is not a string', () => {
      expectMessage({ items: [item()], comment: 5 }, BAD_COMMENT);
      expectMessage({ items: [item()], comment: ['a'] }, BAD_COMMENT);
    });
  });

  describe('saleItemId', () => {
    it.each([
      ['string', '1'],
      ['float', 1.5],
      ['null', null],
    ])('AC-12: rejects a %s saleItemId', (_label, saleItemId) => {
      expectMessage({ items: [item(saleItemId, 1)] }, NOT_FROM_SALE);
    });

    it('AC-12: rejects a missing saleItemId key', () => {
      expectMessage({ items: [{ quantity: 1 }] }, NOT_FROM_SALE);
    });
  });

  describe('fixed order of checks', () => {
    it('empty items and a 501-char comment -> items message', () => {
      expectMessage({ items: [], comment: 'a'.repeat(501) }, NO_ITEMS);
    });

    it('bad quantity and a duplicate -> quantity message', () => {
      expectMessage({ items: [item(5, 0), item(5, 1)] }, BAD_QTY);
    });

    it('duplicate and a long comment -> duplicate message', () => {
      expectMessage({ items: [item(5, 1), item(5, 1)], comment: 'a'.repeat(501) }, DUPLICATE);
    });

    it('bad quantity and a long comment -> quantity message', () => {
      expectMessage({ items: [item(1, -1)], comment: 'a'.repeat(501) }, BAD_QTY);
    });
  });

  describe('normalisation', () => {
    it('returns items and a trimmed-to-null empty comment', () => {
      expect(validateReturnRequest({ items: [item(3, 2), item(4, 1)], comment: '' })).toEqual({
        items: [
          { saleItemId: 3, quantity: 2 },
          { saleItemId: 4, quantity: 1 },
        ],
        comment: null,
      });
    });

    it('turns a whitespace-only comment into null', () => {
      expect(validateReturnRequest({ items: [item()], comment: '   \n ' }).comment).toBeNull();
    });

    it('returns null comment when the comment is absent', () => {
      expect(validateReturnRequest({ items: [item()] }).comment).toBeNull();
    });

    it('keeps a normal comment', () => {
      expect(validateReturnRequest({ items: [item()], comment: 'Брак' }).comment).toBe('Брак');
    });

    it('accepts a comment of exactly 500 characters', () => {
      const comment = 'a'.repeat(500);
      expect(validateReturnRequest({ items: [item()], comment }).comment).toBe(comment);
    });

    it('drops extra fields on the body and on items', () => {
      const result = validateReturnRequest({
        items: [{ saleItemId: 1, quantity: 2, amount: '999.00', extra: true }],
        comment: 'ok',
        refundAmount: '1.00',
        saleId: 7,
      });
      expect(result).toEqual({ items: [{ saleItemId: 1, quantity: 2 }], comment: 'ok' });
      expect(Object.keys(result).sort()).toEqual(['comment', 'items']);
      expect(Object.keys(result.items[0]).sort()).toEqual(['quantity', 'saleItemId']);
    });
  });
});
