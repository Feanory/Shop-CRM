import { describe, it, expect } from 'vitest';
import { scrubText } from './scrub.js';

describe('scrubText', () => {
  it('AC-16: replaces a phone written as +380XXXXXXXXX and keeps the rest of the text', () => {
    expect(scrubText('Client +380671234567 not found')).toBe('Client [прибрано] not found');
  });

  it('AC-16: replaces a phone written as 380XXXXXXXXX', () => {
    expect(scrubText('Client 380671234567 not found')).toBe('Client [прибрано] not found');
  });

  it('AC-16: replaces a standalone phone written as 0XXXXXXXXX', () => {
    expect(scrubText('Phone 0671234567, loyalty card')).toBe('Phone [прибрано], loyalty card');
  });

  it('AC-16: replaces an email and keeps the rest of the text', () => {
    expect(scrubText('Unique constraint on anna.k+shop@example.com failed')).toBe(
      'Unique constraint on [прибрано] failed',
    );
  });

  it('AC-16: replaces every match in one string', () => {
    expect(scrubText('a@b.ua, 0501112233 and +380991112233')).toBe('[прибрано], [прибрано] and [прибрано]');
  });

  it('does not touch a 13-digit barcode', () => {
    expect(scrubText('Barcode 4820024700016 not found')).toBe('Barcode 4820024700016 not found');
  });

  it('does not touch a 13-digit barcode that starts with 0', () => {
    expect(scrubText('Barcode 0123456789012 not found')).toBe('Barcode 0123456789012 not found');
  });

  it('returns text without personal data unchanged', () => {
    expect(scrubText('Invalid `prisma.sale.create()` invocation')).toBe('Invalid `prisma.sale.create()` invocation');
  });

  it('returns an empty string unchanged', () => {
    expect(scrubText('')).toBe('');
  });

  it('handles a 200 KB run of "a" without an @ in under 500 ms', () => {
    const text = 'a'.repeat(200 * 1024);
    const start = performance.now();
    const result = scrubText(text);
    expect(performance.now() - start).toBeLessThan(500);
    expect(result).toBe(text);
  });

  it('handles a 200 KB run of "a." pairs without an @ in under 500 ms', () => {
    const text = 'a.'.repeat(100 * 1024);
    const start = performance.now();
    const result = scrubText(text);
    expect(performance.now() - start).toBeLessThan(500);
    expect(result).toBe(text);
  });
});
