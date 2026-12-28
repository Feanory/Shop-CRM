import { STATUS_CODES } from 'node:http';
import type { ApiErrorCode, ApiErrorParams } from '@crm/shared';

interface ApiErrorEntry {
  status: number;
  message: (params: ApiErrorParams) => string;
}

const fixed = (status: number, text: string): ApiErrorEntry => ({ status, message: () => text });

// Statuses and English texts: docs/features/i18n/contracts.md (catalog).
// Codes returned in-band by the AI features also get a status, used when a route turns them into an error.
export const API_ERRORS: Record<ApiErrorCode, ApiErrorEntry> = {
  CREDENTIALS_REQUIRED: fixed(400, 'Enter login and password'),
  INVALID_CREDENTIALS: fixed(401, 'Wrong login or password'),
  LOGIN_REQUIRED: fixed(401, 'Please sign in'),
  FORBIDDEN: fixed(403, 'Not enough rights'),
  LOGIN_TAKEN: fixed(409, 'This login is already taken'),
  NAME_TAKEN: fixed(409, 'This name is already taken'),
  USER_NOT_FOUND: fixed(404, 'User not found'),
  SELF_ACTION_FORBIDDEN: fixed(409, 'You cannot deactivate, delete or demote yourself'),
  OWN_PASSWORD_VIA_PROFILE: fixed(409, 'Change your own password via "Change password"'),
  USER_HAS_HISTORY: fixed(409, 'The user has sales or returns; deactivate them instead of deleting'),
  WRONG_CURRENT_PASSWORD: fixed(400, 'Current password is wrong'),
  NAME_REQUIRED: fixed(400, 'Enter a name'),
  NAME_TOO_LONG: fixed(400, 'Name: up to 50 characters'),
  LOGIN_INVALID: fixed(400, 'Login: 3–32 characters, Latin letters, digits, . _ -'),
  PASSWORD_TOO_SHORT: fixed(400, 'Password must be at least 8 characters'),
  ROLE_UNKNOWN: fixed(400, 'Unknown role'),
  SALE_NOT_FOUND: { status: 404, message: (params) => `Sale #${params.id} not found` },
  PRODUCT_ARCHIVED: { status: 400, message: (params) => `Product "${params.name}" is archived` },
  PRODUCT_NOT_FOUND: { status: 404, message: (params) => `Product ${params.id} not found` },
  SKU_TAKEN: { status: 409, message: (params) => `SKU "${params.sku}" is already used by "${params.name}"` },
  BARCODE_TAKEN: {
    status: 409,
    message: (params) => `Barcode ${params.barcode} is already used by "${params.name}"`,
  },
  DISCOUNT_EXCEEDS_LINE: { status: 400, message: (params) => `Discount exceeds the sum for "${params.name}"` },
  DISCOUNT_EXCEEDS_SUBTOTAL: fixed(400, 'Discount exceeds subtotal'),
  DISCOUNT_AMOUNT_AND_PERCENT: fixed(400, 'Send either a discount amount or a discount percent, not both'),
  PRICES_CHANGED: fixed(409, 'Prices have changed, check the receipt and pay again'),
  CHANNEL_ONLY_TILL_SALES: fixed(400, 'The channel can be changed only for till sales'),
  DATE_INVALID: fixed(400, 'Date must be in YYYY-MM-DD format'),
  RETURN_ONLY_TILL_SALES: fixed(400, 'Only till sales can be returned'),
  RETURN_ITEM_NOT_FROM_SALE: fixed(400, 'This line is not from this sale'),
  RETURN_ALREADY_FULL: { status: 409, message: (params) => `"${params.name}" has already been fully returned` },
  RETURN_QUANTITY_TOO_HIGH: {
    status: 409,
    message: (params) => `You can return at most ${params.available} pcs of "${params.name}"`,
  },
  RETURN_NO_ITEMS: fixed(400, 'Choose at least one line'),
  RETURN_BAD_QUANTITY: fixed(400, 'Quantity must be a whole number from 1'),
  RETURN_DUPLICATE_ITEM: fixed(400, 'This line is repeated'),
  RETURN_COMMENT_TOO_LONG: fixed(400, 'Comment: up to 500 characters'),
  NOT_ENOUGH_STOCK: { status: 400, message: (params) => `Not enough stock: ${params.stock} left` },
  STOCK_CHANGED_RETRY: fixed(400, 'Stock changed while counting, retry'),
  BARCODE_NOT_FOUND: { status: 404, message: (params) => `No product with barcode ${params.barcode}` },
  SUPPLIER_NOT_FOUND: { status: 404, message: (params) => `Supplier ${params.id} not found` },
  SUPPLIER_REQUIRED: fixed(400, 'Choose a supplier'),
  RECEIPT_NOT_FOUND: { status: 404, message: (params) => `Receipt ${params.id} not found` },
  RECEIPT_EMPTY: fixed(400, 'Receipt has no items'),
  RECEIPT_ALREADY_POSTED: fixed(400, 'Receipt is already posted'),
  RECEIPT_POSTED_READONLY: fixed(400, 'Posted receipt cannot be changed'),
  MATCH_NOT_IN_RECEIPT: fixed(400, 'A remembered match is not part of this receipt'),
  RATE_INVALID: fixed(400, 'Rate must be a number from 0.0001 to 1000, at most 4 decimals'),
  DELIVERY_INVALID: fixed(400, 'Delivery must be a number from 0, at most 2 decimals'),
  FILES_INVALID: fixed(400, 'Up to 10 images or one PDF, 10 MB in total'),
  BODY_TOO_LARGE: fixed(413, 'Up to 10 images or one PDF, 10 MB in total'),
  BODY_UNREADABLE: fixed(400, 'Could not read the request'),
  NO_LINES_FOUND: fixed(422, 'No products found in the images'),
  RECOGNITION_FAILED: fixed(502, 'Could not recognise the invoice, please try again'),
  AI_OVERLOADED: fixed(503, 'Gemini is overloaded, try again in a minute'),
  AI_NOT_CONFIGURED: fixed(503, 'AI is not set up: add a Gemini key to the server settings'),
  AI_KEY_REJECTED: fixed(502, 'Gemini did not accept the key. Check it in the server settings'),
  AI_RATE_LIMITED: fixed(429, 'The free Gemini limit is used up. Try later'),
  AI_UNAVAILABLE: fixed(503, 'AI is not answering now. Try again'),
  AI_REQUEST_REJECTED: fixed(502, 'Gemini rejected the request. Check the model settings on the server'),
  AI_ANSWER_FAILED: fixed(502, 'AI could not answer. Try asking differently'),
  AI_EXPLAIN_FAILED: fixed(502, 'AI could not explain the list'),
  QUESTION_LENGTH: fixed(400, 'A question must be 1 to 500 characters'),
  LANGUAGE_INVALID: fixed(400, 'Language must be "en" or "uk"'),
  STOCKTAKE_NOT_FOUND: { status: 404, message: (params) => `Stocktake #${params.id} not found` },
  STOCKTAKE_ALREADY_ACTIVE: {
    status: 400,
    message: (params) => `Stocktake #${params.id} is already in progress. Finish or delete it first`,
  },
  STOCKTAKE_NO_PRODUCTS: fixed(400, 'No active products for this stocktake'),
  STOCKTAKE_EMPTY: fixed(400, 'The stocktake has no products'),
  STOCKTAKE_ALREADY_POSTED: fixed(400, 'The stocktake is already posted'),
  STOCKTAKE_POSTED_READONLY: fixed(400, 'The stocktake is posted and cannot be changed'),
  ENVELOPE_INVALID: fixed(400, 'Invalid format'),
  TOO_MANY_REQUESTS: fixed(429, 'Too many requests'),
};

export interface CodedBody {
  statusCode: number;
  error: string;
  code: ApiErrorCode;
  params?: ApiErrorParams;
  message: string;
}

export const codedBody = (code: ApiErrorCode, params?: ApiErrorParams): CodedBody => {
  const entry = API_ERRORS[code];
  const body: CodedBody = {
    statusCode: entry.status,
    error: STATUS_CODES[entry.status] ?? 'Error',
    code,
    message: entry.message(params ?? {}),
  };
  if (params) {
    body.params = params;
  }
  return body;
};
