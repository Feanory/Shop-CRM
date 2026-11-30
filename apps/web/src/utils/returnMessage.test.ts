import type { FiscalStatus, SaleReturn } from '@crm/shared';
import { describe, expect, it } from 'vitest';
import { returnSuccessMessage } from './returnMessage';

const makeReturn = (fiscalStatus: FiscalStatus): SaleReturn => ({
  id: 7,
  saleId: 101,
  createdAt: '2026-11-30T11:00:00.000Z',
  total: '300.00',
  paymentMethod: 'CARD',
  fiscalStatus,
  fiscalId: null,
  comment: null,
  userName: null,
  items: [],
});

describe('returnSuccessMessage', () => {
  it.each<FiscalStatus>(['PENDING', 'FISCALIZED', 'SKIPPED'])('AC-4: plain message for %s', (status) => {
    expect(returnSuccessMessage(makeReturn(status))).toBe('Повернення на 300,00 ₴ проведено');
  });

  it('AC-20: warns when the return receipt was not fiscalized', () => {
    expect(returnSuccessMessage(makeReturn('FAILED'))).toBe(
      'Повернення на 300,00 ₴ проведено. Чек повернення не фіскалізовано',
    );
  });
});
