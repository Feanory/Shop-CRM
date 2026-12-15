import { describe, expect, it } from 'vitest';
import { makeSupplier } from '../test/fixtures';
import { supplierFormRules, supplierToFormValues, toNewSupplier } from './supplierForm';

describe('supplierForm', () => {
  it('requires a name and checks the e-mail only when it is filled', () => {
    const rules = supplierFormRules('en');
    expect(rules.name('  ')).toBe('Enter a name');
    expect(rules.name('Аромат')).toBeNull();
    expect(rules.email('')).toBeNull();
    expect(rules.email('office')).toBe('Check the e-mail');
    expect(rules.email('office@example.ua')).toBeNull();
  });

  it('gives the rule texts in Ukrainian for the uk language', () => {
    const rules = supplierFormRules('uk');
    expect(rules.name('  ')).toBe('Вкажіть назву');
    expect(rules.email('office')).toBe('Перевірте e-mail');
    expect(rules.name('Аромат')).toBeNull();
    expect(rules.email('office@example.ua')).toBeNull();
  });

  it('turns a supplier into form values and back', () => {
    const supplier = makeSupplier({ phone: null, note: 'Доставка по вівторках' });

    const values = supplierToFormValues(supplier);

    expect(values).toEqual({
      name: 'Аромат ТОВ',
      phone: '',
      email: 'office@example.ua',
      note: 'Доставка по вівторках',
    });
    expect(toNewSupplier(values)).toEqual({
      name: 'Аромат ТОВ',
      phone: null,
      email: 'office@example.ua',
      note: 'Доставка по вівторках',
    });
  });

  it('trims the input', () => {
    expect(toNewSupplier({ name: ' Аромат ', phone: ' 050 ', email: '', note: ' ' })).toEqual({
      name: 'Аромат',
      phone: '050',
      email: null,
      note: null,
    });
  });
});
