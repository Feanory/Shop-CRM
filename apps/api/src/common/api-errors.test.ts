import { describe, expect, it } from 'vitest';
import type { ApiErrorCode, ApiErrorParams } from '@crm/shared';
import { API_ERRORS, codedBody } from './api-errors.js';

interface Expected {
  /** null = "in-band" in the catalog: the status depends on the route, so it is not pinned here. */
  status: number | null;
  params?: ApiErrorParams;
  message: string;
}

// Statuses and English texts from docs/features/i18n/contracts.md (catalog). "As now" statuses were read at the
// source: users.service.ts:92,121,135,140,146,159,170,175,178.
// Typed as Record<ApiErrorCode, ...> so a code missing here fails typecheck.
const EXPECTED: Record<ApiErrorCode, Expected> = {
  CREDENTIALS_REQUIRED: { status: 400, message: 'Enter login and password' },
  INVALID_CREDENTIALS: { status: 401, message: 'Wrong login or password' },
  LOGIN_REQUIRED: { status: 401, message: 'Please sign in' },
  FORBIDDEN: { status: 403, message: 'Not enough rights' },
  LOGIN_TAKEN: { status: 409, message: 'This login is already taken' },
  NAME_TAKEN: { status: 409, message: 'This name is already taken' },
  USER_NOT_FOUND: { status: 404, message: 'User not found' },
  SELF_ACTION_FORBIDDEN: { status: 409, message: 'You cannot deactivate, delete or demote yourself' },
  OWN_PASSWORD_VIA_PROFILE: { status: 409, message: 'Change your own password via "Change password"' },
  USER_HAS_HISTORY: {
    status: 409,
    message: 'The user has sales or returns; deactivate them instead of deleting',
  },
  WRONG_CURRENT_PASSWORD: { status: 400, message: 'Current password is wrong' },
  NAME_REQUIRED: { status: 400, message: 'Enter a name' },
  NAME_TOO_LONG: { status: 400, message: 'Name: up to 50 characters' },
  LOGIN_INVALID: { status: 400, message: 'Login: 3–32 characters, Latin letters, digits, . _ -' },
  PASSWORD_TOO_SHORT: { status: 400, message: 'Password must be at least 8 characters' },
  ROLE_UNKNOWN: { status: 400, message: 'Unknown role' },
  SALE_NOT_FOUND: { status: 404, params: { id: 999 }, message: 'Sale #999 not found' },
  PRODUCT_ARCHIVED: { status: 400, params: { name: 'Lip balm' }, message: 'Product "Lip balm" is archived' },
  PRODUCT_NOT_FOUND: { status: 404, params: { id: 7 }, message: 'Product 7 not found' },
  DISCOUNT_EXCEEDS_LINE: {
    status: 400,
    params: { name: 'Lip balm' },
    message: 'Discount exceeds the sum for "Lip balm"',
  },
  DISCOUNT_EXCEEDS_SUBTOTAL: { status: 400, message: 'Discount exceeds subtotal' },
  DISCOUNT_AMOUNT_AND_PERCENT: {
    status: 400,
    message: 'Send either a discount amount or a discount percent, not both',
  },
  DATE_INVALID: { status: 400, message: 'Date must be in YYYY-MM-DD format' },
  RETURN_ONLY_TILL_SALES: { status: 400, message: 'Only till sales can be returned' },
  RETURN_ITEM_NOT_FROM_SALE: { status: 400, message: 'This line is not from this sale' },
  RETURN_ALREADY_FULL: {
    status: 409,
    params: { name: 'Lip balm' },
    message: '"Lip balm" has already been fully returned',
  },
  RETURN_QUANTITY_TOO_HIGH: {
    status: 409,
    params: { available: 2, name: 'Lip balm' },
    message: 'You can return at most 2 pcs of "Lip balm"',
  },
  RETURN_NO_ITEMS: { status: 400, message: 'Choose at least one line' },
  RETURN_BAD_QUANTITY: { status: 400, message: 'Quantity must be a whole number from 1' },
  RETURN_DUPLICATE_ITEM: { status: 400, message: 'This line is repeated' },
  RETURN_COMMENT_TOO_LONG: { status: 400, message: 'Comment: up to 500 characters' },
  NOT_ENOUGH_STOCK: { status: 400, params: { stock: 3 }, message: 'Not enough stock: 3 left' },
  STOCK_CHANGED_RETRY: { status: 400, message: 'Stock changed while counting, retry' },
  BARCODE_NOT_FOUND: {
    status: 404,
    params: { barcode: '4820000000011' },
    message: 'No product with barcode 4820000000011',
  },
  SUPPLIER_NOT_FOUND: { status: 404, params: { id: 4 }, message: 'Supplier 4 not found' },
  SUPPLIER_REQUIRED: { status: 400, message: 'Choose a supplier' },
  RECEIPT_NOT_FOUND: { status: 404, params: { id: 12 }, message: 'Receipt 12 not found' },
  RECEIPT_EMPTY: { status: 400, message: 'Receipt has no items' },
  RECEIPT_ALREADY_POSTED: { status: 400, message: 'Receipt is already posted' },
  RECEIPT_POSTED_READONLY: { status: 400, message: 'Posted receipt cannot be changed' },
  MATCH_NOT_IN_RECEIPT: { status: 400, message: 'A remembered match is not part of this receipt' },
  RATE_INVALID: {
    status: 400,
    message: 'Rate must be a number from 0.0001 to 1000, at most 4 decimals',
  },
  DELIVERY_INVALID: { status: 400, message: 'Delivery must be a number from 0, at most 2 decimals' },
  FILES_INVALID: { status: 400, message: 'Up to 10 images or one PDF, 10 MB in total' },
  BODY_TOO_LARGE: { status: 413, message: 'Up to 10 images or one PDF, 10 MB in total' },
  BODY_UNREADABLE: { status: 400, message: 'Could not read the request' },
  NO_LINES_FOUND: { status: 422, message: 'No products found in the images' },
  RECOGNITION_FAILED: { status: 502, message: 'Could not recognise the invoice, please try again' },
  AI_OVERLOADED: { status: 503, message: 'Gemini is overloaded, try again in a minute' },
  AI_NOT_CONFIGURED: { status: 503, message: 'AI is not set up: add a Gemini key to the server settings' },
  AI_KEY_REJECTED: { status: 502, message: 'Gemini did not accept the key. Check it in the server settings' },
  AI_RATE_LIMITED: { status: null, message: 'The free Gemini limit is used up. Try later' },
  AI_UNAVAILABLE: { status: null, message: 'AI is not answering now. Try again' },
  AI_REQUEST_REJECTED: {
    status: null,
    message: 'Gemini rejected the request. Check the model settings on the server',
  },
  AI_ANSWER_FAILED: { status: null, message: 'AI could not answer. Try asking differently' },
  AI_EXPLAIN_FAILED: { status: null, message: 'AI could not explain the list' },
  QUESTION_LENGTH: { status: 400, message: 'A question must be 1 to 500 characters' },
  LANGUAGE_INVALID: { status: 400, message: 'Language must be "en" or "uk"' },
  STOCKTAKE_NOT_FOUND: { status: 404, params: { id: 5 }, message: 'Stocktake #5 not found' },
  STOCKTAKE_ALREADY_ACTIVE: {
    status: 400,
    params: { id: 5 },
    message: 'Stocktake #5 is already in progress. Finish or delete it first',
  },
  STOCKTAKE_NO_PRODUCTS: { status: 400, message: 'No active products for this stocktake' },
  STOCKTAKE_EMPTY: { status: 400, message: 'The stocktake has no products' },
  STOCKTAKE_ALREADY_POSTED: { status: 400, message: 'The stocktake is already posted' },
  STOCKTAKE_POSTED_READONLY: { status: 400, message: 'The stocktake is posted and cannot be changed' },
  ENVELOPE_INVALID: { status: 400, message: 'Invalid format' },
  TOO_MANY_REQUESTS: { status: 429, message: 'Too many requests' },
};

const CODES = Object.keys(EXPECTED) as ApiErrorCode[];

describe('API_ERRORS catalog', () => {
  it('has exactly the codes of the contract (66)', () => {
    expect(CODES).toHaveLength(66);
    expect(Object.keys(API_ERRORS).sort()).toEqual([...CODES].sort());
  });

  it.each(CODES)('%s builds its English message from params', (code) => {
    const expected = EXPECTED[code];
    expect(API_ERRORS[code].message(expected.params ?? {})).toBe(expected.message);
  });

  it.each(CODES.filter((code) => EXPECTED[code].status !== null))('%s has its catalog status', (code) => {
    expect(API_ERRORS[code].status).toBe(EXPECTED[code].status);
  });

  it('in-band codes still carry a valid HTTP status', () => {
    for (const code of CODES.filter((item) => EXPECTED[item].status === null)) {
      expect(API_ERRORS[code].status).toBeGreaterThanOrEqual(400);
      expect(API_ERRORS[code].status).toBeLessThan(600);
    }
  });
});

describe('codedBody', () => {
  it('builds the body the recognize middleware sends for BODY_TOO_LARGE', () => {
    expect(codedBody('BODY_TOO_LARGE')).toEqual({
      statusCode: 413,
      error: 'Payload Too Large',
      code: 'BODY_TOO_LARGE',
      message: 'Up to 10 images or one PDF, 10 MB in total',
    });
  });

  it('builds the body for BODY_UNREADABLE', () => {
    expect(codedBody('BODY_UNREADABLE')).toEqual({
      statusCode: 400,
      error: 'Bad Request',
      code: 'BODY_UNREADABLE',
      message: 'Could not read the request',
    });
  });

  it('includes params and the message built from them', () => {
    expect(codedBody('SALE_NOT_FOUND', { id: 999 })).toEqual({
      statusCode: 404,
      error: 'Not Found',
      code: 'SALE_NOT_FOUND',
      params: { id: 999 },
      message: 'Sale #999 not found',
    });
  });

  it('has no params key when none are given', () => {
    expect(codedBody('FORBIDDEN')).not.toHaveProperty('params');
  });
});
