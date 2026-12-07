import { describe, expect, it } from 'vitest';
import { scrub } from './scrub';

describe('scrub', () => {
  it('AC-16: replaces +380671234567 with [прибрано]', () => {
    expect(scrub('Client +380671234567 failed')).toBe('Client [прибрано] failed');
  });

  it('AC-16: replaces 380671234567 with [прибрано]', () => {
    expect(scrub('Client 380671234567 failed')).toBe('Client [прибрано] failed');
  });

  it('AC-16: replaces 0671234567 with [прибрано]', () => {
    expect(scrub('Client 0671234567 failed')).toBe('Client [прибрано] failed');
  });

  it('AC-16: replaces an email with [прибрано]', () => {
    expect(scrub('User anna.k@example.com not found')).toBe('User [прибрано] not found');
  });

  it('AC-16: replaces several values and keeps the rest of the text', () => {
    expect(scrub('a@b.ua called 0671234567 and +380501112233')).toBe(
      '[прибрано] called [прибрано] and [прибрано]',
    );
  });

  it('leaves a 13-digit barcode untouched', () => {
    expect(scrub('Barcode 4820000000019 not found')).toBe('Barcode 4820000000019 not found');
  });

  it('leaves text without personal data untouched', () => {
    expect(scrub('Cannot read properties of undefined')).toBe('Cannot read properties of undefined');
  });
});
