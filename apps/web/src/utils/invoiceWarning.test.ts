import type { InvoiceWarning } from '@crm/shared';
import { describe, expect, it } from 'vitest';
import { invoiceWarningText } from './invoiceWarning';

const subtotal: InvoiceWarning = { code: 'SUBTOTAL_MISMATCH', params: { linesSum: '120.00', subtotal: '125.00' } };
const delivery: InvoiceWarning = { code: 'DELIVERY_NOT_DISTRIBUTED', params: { delivery: '12.00' } };
const taxOnly: InvoiceWarning = { code: 'EXTRAS_NOT_INCLUDED', params: { tax: '5.00', orderDiscount: null } };
const discountOnly: InvoiceWarning = { code: 'EXTRAS_NOT_INCLUDED', params: { tax: null, orderDiscount: '10.00' } };
const both: InvoiceWarning = { code: 'EXTRAS_NOT_INCLUDED', params: { tax: '5.00', orderDiscount: '10.00' } };

describe('invoiceWarningText', () => {
  it('AC-20: SUBTOTAL_MISMATCH in English', () => {
    expect(invoiceWarningText(subtotal, 'en')).toBe(
      'Line total $120.00 does not match the invoice subtotal $125.00. A screenshot may be missing',
    );
  });

  it('AC-20: SUBTOTAL_MISMATCH in Ukrainian, the current text with the same numbers', () => {
    expect(invoiceWarningText(subtotal, 'uk')).toBe(
      'Сума рядків $120.00 не збігається з підсумком накладної $125.00. Можливо, якийсь скріншот пропущено',
    );
  });

  it('AC-20: DELIVERY_NOT_DISTRIBUTED in both languages', () => {
    expect(invoiceWarningText(delivery, 'en')).toBe('Delivery $12.00 is not distributed: no lines with a sum');
    expect(invoiceWarningText(delivery, 'uk')).toBe('Доставку $12.00 не розподілено: немає рядків із сумою');
  });

  it('AC-20: EXTRAS_NOT_INCLUDED with tax only', () => {
    expect(invoiceWarningText(taxOnly, 'en')).toBe(
      'The invoice has tax $5.00. It is not included in the purchase price',
    );
    expect(invoiceWarningText(taxOnly, 'uk')).toBe('У накладній є податок $5.00. У ціну закупівлі вони не враховані');
  });

  it('AC-20: EXTRAS_NOT_INCLUDED with an order discount only', () => {
    expect(invoiceWarningText(discountOnly, 'en')).toBe(
      'The invoice has an order discount $10.00. It is not included in the purchase price',
    );
    expect(invoiceWarningText(discountOnly, 'uk')).toBe(
      'У накладній є знижка на замовлення $10.00. У ціну закупівлі вони не враховані',
    );
  });

  it('AC-20: EXTRAS_NOT_INCLUDED with tax and an order discount', () => {
    expect(invoiceWarningText(both, 'en')).toBe(
      'The invoice has tax $5.00 and an order discount $10.00. They are not included in the purchase price',
    );
    expect(invoiceWarningText(both, 'uk')).toBe(
      'У накладній є податок $5.00 і знижка на замовлення $10.00. У ціну закупівлі вони не враховані',
    );
  });
});
