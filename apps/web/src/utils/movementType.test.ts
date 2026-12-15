import { describe, expect, it } from 'vitest';
import { formatQuantityChange, movementTypeInfo, movementTypeOptions } from './movementType';

describe('movementType', () => {
  it('AC-23: gives English labels and unchanged colors for each type', () => {
    expect(movementTypeInfo('RECEIPT', 'en')).toEqual({ label: 'Receipt', color: 'green' });
    expect(movementTypeInfo('SALE', 'en')).toEqual({ label: 'Sale', color: 'blue' });
    expect(movementTypeInfo('WRITE_OFF', 'en')).toEqual({ label: 'Write-off', color: 'red' });
    expect(movementTypeInfo('ADJUSTMENT', 'en')).toEqual({ label: 'Stock correction', color: 'orange' });
    expect(movementTypeInfo('RETURN', 'en')).toEqual({ label: 'Return', color: 'teal' });
  });

  it('AC-23: gives Ukrainian labels and unchanged colors for each type', () => {
    expect(movementTypeInfo('RECEIPT', 'uk')).toEqual({ label: 'Прихід', color: 'green' });
    expect(movementTypeInfo('SALE', 'uk')).toEqual({ label: 'Продаж', color: 'blue' });
    expect(movementTypeInfo('WRITE_OFF', 'uk')).toEqual({ label: 'Списання', color: 'red' });
    expect(movementTypeInfo('ADJUSTMENT', 'uk')).toEqual({ label: 'Інвентаризація', color: 'orange' });
    expect(movementTypeInfo('RETURN', 'uk')).toEqual({ label: 'Повернення', color: 'teal' });
  });

  it('lists the options in the given language, keeping the values', () => {
    expect(movementTypeOptions('en')).toEqual([
      { value: 'RECEIPT', label: 'Receipt' },
      { value: 'SALE', label: 'Sale' },
      { value: 'WRITE_OFF', label: 'Write-off' },
      { value: 'ADJUSTMENT', label: 'Stock correction' },
      { value: 'RETURN', label: 'Return' },
    ]);
    expect(movementTypeOptions('uk')).toHaveLength(5);
    expect(movementTypeOptions('uk')[0]).toEqual({ value: 'RECEIPT', label: 'Прихід' });
  });

  it('shows the sign of a quantity change', () => {
    expect(formatQuantityChange(5)).toBe('+5');
    expect(formatQuantityChange(-2)).toBe('-2');
    expect(formatQuantityChange(0)).toBe('0');
  });
});
