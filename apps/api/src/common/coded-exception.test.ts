import { HttpException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { CodedException } from './coded-exception.js';

describe('CodedException', () => {
  it('is an HttpException with the catalog status', () => {
    const exception = new CodedException('SALE_NOT_FOUND', { id: 999 });

    expect(exception).toBeInstanceOf(HttpException);
    expect(exception.getStatus()).toBe(404);
  });

  it('AC-15: the body has statusCode, error, code, params and an English message', () => {
    const exception = new CodedException('SALE_NOT_FOUND', { id: 999 });

    expect(exception.getResponse()).toEqual({
      statusCode: 404,
      error: 'Not Found',
      code: 'SALE_NOT_FOUND',
      params: { id: 999 },
      message: 'Sale #999 not found',
    });
  });

  it('leaves params out when the text has no values', () => {
    const exception = new CodedException('LOGIN_REQUIRED');

    expect(exception.getStatus()).toBe(401);
    expect(exception.getResponse()).toEqual({
      statusCode: 401,
      error: 'Unauthorized',
      code: 'LOGIN_REQUIRED',
      message: 'Please sign in',
    });
    expect(exception.getResponse()).not.toHaveProperty('params');
  });

  it('builds the message from a numeric param', () => {
    const exception = new CodedException('NOT_ENOUGH_STOCK', { stock: 2 });

    expect(exception.getStatus()).toBe(400);
    expect(exception.message).toBe('Not enough stock: 2 left');
  });

  it('uses the status of the catalog for a 409 code', () => {
    const exception = new CodedException('RETURN_QUANTITY_TOO_HIGH', { available: 1, name: 'Soap' });

    expect(exception.getStatus()).toBe(409);
    expect(exception.getResponse()).toMatchObject({
      statusCode: 409,
      error: 'Conflict',
      message: 'You can return at most 1 pcs of "Soap"',
    });
  });
});
