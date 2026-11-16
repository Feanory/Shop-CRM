import { describe, expect, it } from 'vitest';
import { makeProduct } from '../test/fixtures';
import { emptyProductForm, productFormRules, productToFormValues, toNewProduct } from './productForm';

describe('toNewProduct', () => {
  it('trims text and converts numbers', () => {
    const product = toNewProduct({
      sku: ' A1 ',
      name: 'Мило ',
      barcode: '482',
      brand: 'Lavanda',
      category: ' soap ',
      purchasePrice: '30',
      retailPrice: '49.90',
      minStock: '2',
      scentNotes: [' лаванда ', 'м’ята'],
    });

    expect(product).toEqual({
      sku: 'A1',
      name: 'Мило',
      barcode: '482',
      brand: 'Lavanda',
      category: 'soap',
      purchasePrice: 30,
      retailPrice: 49.9,
      minStock: 2,
      scentNotes: ['лаванда', 'м’ята'],
    });
  });

  it('turns empty optional fields into null and empty numbers into 0', () => {
    const product = toNewProduct({ ...emptyProductForm, sku: 'A1', name: 'Мило', retailPrice: 10, barcode: ' ', minStock: '' });

    expect(product.barcode).toBeNull();
    expect(product.brand).toBeNull();
    expect(product.category).toBeNull();
    expect(product.purchasePrice).toBe(0);
    expect(product.minStock).toBe(0);
    expect(product.scentNotes).toEqual([]);
  });
});

describe('productToFormValues', () => {
  it('fills the form from a product, nulls become empty strings', () => {
    const values = productToFormValues(makeProduct({ barcode: null, category: null, purchasePrice: '30.50' }));

    expect(values).toMatchObject({ sku: 'SKU-1', barcode: '', category: '', purchasePrice: 30.5, retailPrice: 50 });
  });

  it('round-trips through toNewProduct', () => {
    const product = makeProduct({ category: 'soap' });

    expect(toNewProduct(productToFormValues(product))).toMatchObject({
      sku: product.sku,
      category: 'soap',
      retailPrice: 50,
      purchasePrice: 30,
      minStock: 2,
    });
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
