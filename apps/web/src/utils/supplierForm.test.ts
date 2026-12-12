import { describe, expect, it } from 'vitest';
import { makeSupplier } from '../test/fixtures';
import { supplierFormRules, supplierToFormValues, toNewSupplier } from './supplierForm';

describe('supplierForm', () => {
  it('requires a name and checks the e-mail only when it is filled', () => {
    expect(supplierFormRules.name('  ')).toBe('Вкажіть назву');
    expect(supplierFormRules.name('Аромат')).toBeNull();
    expect(supplierFormRules.email('')).toBeNull();
    expect(supplierFormRules.email('office')).toBe('Перевірте e-mail');
    expect(supplierFormRules.email('office@example.ua')).toBeNull();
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
