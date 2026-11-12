import { describe, expect, it } from 'vitest';
import { emptyProductForm, productFormRules, toNewProduct } from './productForm';

describe('toNewProduct', () => {
  it('trims text and converts the price to a number', () => {
    const product = toNewProduct({
      sku: ' A1 ',
      name: 'Мило ',
      barcode: '482',
      brand: 'Lavanda',
      retailPrice: '49.90',
      scentNotes: [' лаванда ', 'м’ята'],
    });

    expect(product).toEqual({
      sku: 'A1',
      name: 'Мило',
      barcode: '482',
      brand: 'Lavanda',
      retailPrice: 49.9,
      scentNotes: ['лаванда', 'м’ята'],
    });
  });

  it('turns empty optional fields into null', () => {
    const product = toNewProduct({ ...emptyProductForm, sku: 'A1', name: 'Мило', retailPrice: 10, barcode: ' ' });

    expect(product.barcode).toBeNull();
    expect(product.brand).toBeNull();
    expect(product.scentNotes).toEqual([]);
  });
});

describe('productFormRules', () => {
  it('requires sku and name', () => {
    expect(productFormRules.sku(' ')).toBe('Вкажіть артикул');
    expect(productFormRules.sku('A1')).toBeNull();
    expect(productFormRules.name('')).toBe('Вкажіть назву');
    expect(productFormRules.name('Мило')).toBeNull();
  });

  it('requires a non-negative price', () => {
    expect(productFormRules.retailPrice('')).toBe('Вкажіть ціну');
    expect(productFormRules.retailPrice(-1)).toBe('Вкажіть ціну');
    expect(productFormRules.retailPrice(0)).toBeNull();
    expect(productFormRules.retailPrice(49.9)).toBeNull();
  });
});
