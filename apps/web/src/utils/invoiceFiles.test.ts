import { describe, expect, it } from 'vitest';
import { getInvoiceMimeType } from './invoiceFiles';

const file = (name: string, type = '') => new File(['x'], name, { type });

describe('getInvoiceMimeType', () => {
  it('AC-4: uses File.type when it is set', () => {
    expect(getInvoiceMimeType(file('scan.bin', 'image/webp'))).toBe('image/webp');
  });

  it.each([
    ['a.jpg', 'image/jpeg'],
    ['a.jpeg', 'image/jpeg'],
    ['a.png', 'image/png'],
    ['a.webp', 'image/webp'],
    ['a.heic', 'image/heic'],
    ['a.pdf', 'application/pdf'],
  ])('AC-4: falls back to the extension of %s', (name, expected) => {
    expect(getInvoiceMimeType(file(name))).toBe(expected);
  });

  it('matches the extension case-insensitively', () => {
    expect(getInvoiceMimeType(file('IMG_0001.HEIC'))).toBe('image/heic');
    expect(getInvoiceMimeType(file('Scan.JPG'))).toBe('image/jpeg');
  });

  it('returns null for an unknown type and extension', () => {
    expect(getInvoiceMimeType(file('notes.txt'))).toBeNull();
    expect(getInvoiceMimeType(file('noextension'))).toBeNull();
  });
});
