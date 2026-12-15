import type { FiscalStatus, SaleReturn } from '@crm/shared';
import { describe, expect, it } from 'vitest';
import { returnSuccessMessage } from './returnMessage';

const makeReturn = (fiscalStatus: FiscalStatus, total = '300.00'): SaleReturn => ({
  id: 7,
  saleId: 101,
  createdAt: '2026-11-30T11:00:00.000Z',
  total,
  paymentMethod: 'CARD',
  fiscalStatus,
  fiscalId: null,
  comment: null,
  userName: null,
  items: [],
});

describe('returnSuccessMessage', () => {
  it.each<FiscalStatus>(['PENDING', 'FISCALIZED', 'SKIPPED'])('AC-8: plain English message for %s', (status) => {
    expect(returnSuccessMessage(makeReturn(status), 'en')).toBe('Return of 300.00 UAH completed');
  });

  it.each<FiscalStatus>(['PENDING', 'FISCALIZED', 'SKIPPED'])('AC-8: plain Ukrainian message for %s', (status) => {
    expect(returnSuccessMessage(makeReturn(status), 'uk')).toBe('Повернення на 300,00 грн проведено');
  });

  it('AC-8: English message uses the money format with thousands', () => {
    expect(returnSuccessMessage(makeReturn('FISCALIZED', '1234.50'), 'en')).toBe('Return of 1,234.50 UAH completed');
  });

  it('AC-8: Ukrainian message uses the money format with thousands and no "₴"', () => {
    const message = returnSuccessMessage(makeReturn('FISCALIZED', '1234.50'), 'uk');

    expect(message).toBe('Повернення на 1 234,50 грн проведено');
    expect(message).not.toContain('₴');
  });

  it('warns in English when the return receipt was not fiscalized', () => {
    expect(returnSuccessMessage(makeReturn('FAILED'), 'en')).toBe(
      'Return of 300.00 UAH completed. The return receipt was not fiscalized',
    );
  });

  it('warns in Ukrainian when the return receipt was not fiscalized', () => {
    expect(returnSuccessMessage(makeReturn('FAILED'), 'uk')).toBe(
      'Повернення на 300,00 грн проведено. Чек повернення не фіскалізовано',
    );
  });
});
