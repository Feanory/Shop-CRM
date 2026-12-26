import { describe, expect, it } from 'vitest';
import type { ApiErrorCode, ApiErrorParams } from '@crm/shared';
import { API_ERRORS } from './api-errors.js';

// The catalog itself is data and is not repeated here; `Record<ApiErrorCode, ...>` already makes it complete.
describe('API_ERRORS catalog', () => {
  it('every code has a client or server error status and a text', () => {
    for (const [code, entry] of Object.entries(API_ERRORS)) {
      expect(entry.status, code).toBeGreaterThanOrEqual(400);
      expect(entry.status, code).toBeLessThan(600);
      expect(entry.message({}).trim(), code).not.toBe('');
    }
  });

  // The params each code is thrown with: a misspelled name in the catalog would show "undefined" to the user.
  const WITH_PARAMS: [ApiErrorCode, ApiErrorParams][] = [
    ['SALE_NOT_FOUND', { id: 999 }],
    ['PRODUCT_ARCHIVED', { name: 'Lip balm' }],
    ['PRODUCT_NOT_FOUND', { id: 7 }],
    ['SKU_TAKEN', { sku: 'LB-1', name: 'Lip balm' }],
    ['BARCODE_TAKEN', { barcode: '4820000000011', name: 'Lip balm' }],
    ['DISCOUNT_EXCEEDS_LINE', { name: 'Lip balm' }],
    ['RETURN_ALREADY_FULL', { name: 'Lip balm' }],
    ['RETURN_QUANTITY_TOO_HIGH', { available: 2, name: 'Lip balm' }],
    ['NOT_ENOUGH_STOCK', { stock: 3 }],
    ['BARCODE_NOT_FOUND', { barcode: '4820000000011' }],
    ['SUPPLIER_NOT_FOUND', { id: 4 }],
    ['RECEIPT_NOT_FOUND', { id: 12 }],
    ['STOCKTAKE_NOT_FOUND', { id: 5 }],
    ['STOCKTAKE_ALREADY_ACTIVE', { id: 5 }],
  ];

  it('the text of a code with params shows every param', () => {
    for (const [code, params] of WITH_PARAMS) {
      const message = API_ERRORS[code].message(params);
      expect(message, code).not.toContain('undefined');
      for (const value of Object.values(params)) {
        expect(message, code).toContain(String(value));
      }
    }
  });

  it('the list above has every code whose text uses params', () => {
    const codes = Object.keys(API_ERRORS) as ApiErrorCode[];
    const usingParams = codes.filter((code) => API_ERRORS[code].message({}).includes('undefined'));

    expect(usingParams.sort()).toEqual(WITH_PARAMS.map(([code]) => code).sort());
  });
});
