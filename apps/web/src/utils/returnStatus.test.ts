import { describe, expect, it } from 'vitest';
import { returnStatusLabel } from './returnStatus';

describe('returnStatus', () => {
  it('has no label for a sale without returns', () => {
    expect(returnStatusLabel('NONE')).toBe('');
  });

  it('labels partial and full returns', () => {
    expect(returnStatusLabel('PARTIAL')).toBe('Частково');
    expect(returnStatusLabel('FULL')).toBe('Повернено повністю');
  });
});
