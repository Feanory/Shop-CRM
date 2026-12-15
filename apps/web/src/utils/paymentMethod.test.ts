import { describe, expect, it } from 'vitest';
import { paymentMethodLabel } from './paymentMethod';

describe('paymentMethod', () => {
  it('has a Ukrainian label for every payment method', () => {
    expect(paymentMethodLabel('CARD', 'uk')).toBe('Картка');
    expect(paymentMethodLabel('CASH', 'uk')).toBe('Готівка');
  });
});
