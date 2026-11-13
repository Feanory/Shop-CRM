import { describe, expect, it } from 'vitest';
import { formatQuantityChange, movementTypeInfo, movementTypeOptions } from './movementType';

describe('movementType', () => {
  it('gives a label and color for each type', () => {
    expect(movementTypeInfo('WRITE_OFF')).toEqual({ label: 'Списання', color: 'red' });
    expect(movementTypeOptions).toHaveLength(5);
    expect(movementTypeOptions[0]).toEqual({ value: 'RECEIPT', label: 'Прихід' });
  });

  it('shows the sign of a quantity change', () => {
    expect(formatQuantityChange(5)).toBe('+5');
    expect(formatQuantityChange(-2)).toBe('-2');
    expect(formatQuantityChange(0)).toBe('0');
  });
});
