import { describe, expect, it } from 'vitest';
import { returnStatusColor, returnStatusLabel } from './returnStatus';

describe('returnStatus', () => {
  it('has no label for a sale without returns, in both languages', () => {
    expect(returnStatusLabel('NONE', 'en')).toBe('');
    expect(returnStatusLabel('NONE', 'uk')).toBe('');
  });

  it('labels partial and full returns in English', () => {
    expect(returnStatusLabel('PARTIAL', 'en')).toBe('Partly returned');
    expect(returnStatusLabel('FULL', 'en')).toBe('Fully returned');
  });

  it('labels partial and full returns in Ukrainian', () => {
    expect(returnStatusLabel('PARTIAL', 'uk')).toBe('Частково');
    expect(returnStatusLabel('FULL', 'uk')).toBe('Повернено повністю');
  });

  it('keeps the colors', () => {
    expect(returnStatusColor('NONE')).toBe('gray');
    expect(returnStatusColor('PARTIAL')).toBe('orange');
    expect(returnStatusColor('FULL')).toBe('red');
  });
});
