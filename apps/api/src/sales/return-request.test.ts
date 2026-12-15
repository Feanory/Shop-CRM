import { describe, it, expect } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import type { ApiErrorCode } from '@crm/shared';
import { API_ERRORS } from '../common/api-errors.js';
import { expectCoded } from '../test/expect-coded.js';
import { validateReturnRequest } from './return-request.js';

const NO_ITEMS = 'RETURN_NO_ITEMS';
const BAD_QTY = 'RETURN_BAD_QUANTITY';
const DUPLICATE = 'RETURN_DUPLICATE_ITEM';
const BAD_COMMENT = 'RETURN_COMMENT_TOO_LONG';
const NOT_FROM_SALE = 'RETURN_ITEM_NOT_FROM_SALE';

const catchError = (body: unknown): BadRequestException => {
  try {
    validateReturnRequest(body);
  } catch (error) {
    return error as BadRequestException;
  }
  throw new Error('validateReturnRequest did not throw');
};

/** One problem: 400, top-level code, English message from the catalog. */
const expectMessage = async (body: unknown, code: ApiErrorCode) => {
  await expectCoded(() => validateReturnRequest(body), code);
};

/** Several problems: 400, no top-level code, one item per problem in this order. */
const expectProblems = (body: unknown, codes: ApiErrorCode[]) => {
  const error = catchError(body);
  expect(error).toBeInstanceOf(BadRequestException);
  expect(error.getStatus()).toBe(400);
  const response = error.getResponse() as Record<string, unknown>;
  expect(response.code).toBeUndefined();
  expect(response.errors).toEqual(codes.map((code) => ({ code, message: API_ERRORS[code].message({}) })));
  expect(response.message).toEqual(codes.map((code) => API_ERRORS[code].message({})));
};

const item = (saleItemId: unknown = 1, quantity: unknown = 1) => ({ saleItemId, quantity });

describe('validateReturnRequest', () => {
  describe('step 1: items', () => {
    it('AC-11: rejects a body without items', async () => {
      await expectMessage({}, NO_ITEMS);
    });

    it('AC-11: rejects an empty items array', async () => {
      await expectMessage({ items: [] }, NO_ITEMS);
    });

    it('AC-11: rejects items that is not an array', async () => {
      await expectMessage({ items: 'x' }, NO_ITEMS);
      await expectMessage({ items: { saleItemId: 1, quantity: 1 } }, NO_ITEMS);
    });

    it('AC-11: rejects a null or non-object body', async () => {
      await expectMessage(null, NO_ITEMS);
      await expectMessage(undefined, NO_ITEMS);
      await expectMessage('x', NO_ITEMS);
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
    ])('AC-12: rejects quantity %s', async (_label, quantity) => {
      await expectMessage({ items: [item(1, quantity)] }, BAD_QTY);
    });

    it('AC-12: rejects a missing quantity key', async () => {
      await expectMessage({ items: [{ saleItemId: 1 }] }, BAD_QTY);
    });

    it('AC-12: rejects when only one of several quantities is bad', async () => {
      await expectMessage({ items: [item(1, 1), item(2, 0)] }, BAD_QTY);
    });
  });

  describe('step 3: duplicates', () => {
    it('AC-12: rejects the same saleItemId twice', async () => {
      await expectMessage({ items: [item(5, 1), item(5, 2)] }, DUPLICATE);
    });
  });

  describe('step 4: comment', () => {
    it('AC-18: rejects a comment longer than 500 characters', async () => {
      await expectMessage({ items: [item()], comment: 'a'.repeat(501) }, BAD_COMMENT);
    });

    it('AC-18: rejects a comment that is not a string', async () => {
      await expectMessage({ items: [item()], comment: 5 }, BAD_COMMENT);
      await expectMessage({ items: [item()], comment: ['a'] }, BAD_COMMENT);
    });
  });

  describe('saleItemId', () => {
    it.each([
      ['string', '1'],
      ['float', 1.5],
      ['null', null],
    ])('AC-12: rejects a %s saleItemId', async (_label, saleItemId) => {
      await expectMessage({ items: [item(saleItemId, 1)] }, NOT_FROM_SALE);
    });

    it('AC-12: rejects a missing saleItemId key', async () => {
      await expectMessage({ items: [{ quantity: 1 }] }, NOT_FROM_SALE);
    });
  });

  describe('all problems together', () => {
    it('reports every problem in the order items, quantity, duplicates, comment', () => {
      expectProblems({ items: [item(5, 0), item(5, 1)], comment: 'a'.repeat(501) }, [BAD_QTY, DUPLICATE, BAD_COMMENT]);
    });

    it('empty items and a 501-char comment give both problems, items first', () => {
      expectProblems({ items: [], comment: 'a'.repeat(501) }, [NO_ITEMS, BAD_COMMENT]);
    });

    it('bad quantity and a duplicate give both, quantity first', () => {
      expectProblems({ items: [item(5, 0), item(5, 1)] }, [BAD_QTY, DUPLICATE]);
    });

    it('a duplicate and a long comment give both, duplicate first', () => {
      expectProblems({ items: [item(5, 1), item(5, 1)], comment: 'a'.repeat(501) }, [DUPLICATE, BAD_COMMENT]);
    });

    it('a bad quantity and a long comment give both, quantity first', () => {
      expectProblems({ items: [item(1, -1)], comment: 'a'.repeat(501) }, [BAD_QTY, BAD_COMMENT]);
    });

    it('identical problems are reported once: two bad quantities give one quantity item', () => {
      expectProblems({ items: [item(1, 0), item(2, -1)], comment: 'a'.repeat(501) }, [BAD_QTY, BAD_COMMENT]);
    });

    it('identical problems are reported once: the same id three times gives one duplicate item', () => {
      expectProblems({ items: [item(5, 1), item(5, 1), item(5, 1)], comment: 5 }, [DUPLICATE, BAD_COMMENT]);
    });

    it('a body that is not an object, with no items, reports only the items problem', async () => {
      await expectMessage(null, NO_ITEMS);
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
