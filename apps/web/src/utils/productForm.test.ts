import { describe, expect, it } from 'vitest';
import { readProductForm, splitByComma } from './productForm';

function formData(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    data.set(name, value);
  }
  return data;
}

describe('readProductForm', () => {
  it('reads all fields', () => {
    const product = readProductForm(
      formData({
        sku: ' A1 ',
        name: 'Мило',
        barcode: '482',
        brand: 'Lavanda',
        retailPrice: '49.90',
        scentNotes: 'лаванда, м’ята',
      }),
    );

    expect(product).toEqual({
      sku: 'A1',
      name: 'Мило',
      barcode: '482',
      brand: 'Lavanda',
      retailPrice: 49.9,
      scentNotes: ['лаванда', 'м’ята'],
    });
  });

  it('turns empty optional fields into null and an empty notes list', () => {
    const product = readProductForm(formData({ sku: 'A1', name: 'Мило', retailPrice: '10', barcode: ' ' }));

    expect(product.barcode).toBeNull();
    expect(product.brand).toBeNull();
    expect(product.scentNotes).toEqual([]);
  });
});

describe('splitByComma', () => {
  it('trims parts and drops empty ones', () => {
    expect(splitByComma(' ваніль, ,амбра, ')).toEqual(['ваніль', 'амбра']);
  });

  it('returns an empty list for an empty string', () => {
    expect(splitByComma('')).toEqual([]);
  });
});
