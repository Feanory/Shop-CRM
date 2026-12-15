import type { Product } from '@crm/shared';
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
    const product = toNewProduct({
      ...emptyProductForm,
      sku: 'A1',
      name: 'Мило',
      retailPrice: 10,
      barcode: ' ',
      minStock: '',
    });

    expect(product.barcode).toBeNull();
    expect(product.brand).toBeNull();
    expect(product.category).toBeNull();
    expect(product.purchasePrice).toBe(0);
    expect(product.minStock).toBe(0);
    expect(product.scentNotes).toEqual([]);
  });
});

describe('toNewProduct without cost (seller)', () => {
  it('AC-12: showCost=false builds a body without the purchasePrice key', () => {
    const body = toNewProduct(
      { ...emptyProductForm, sku: 'A1', name: 'Мило', retailPrice: '49.90', purchasePrice: '30' },
      { showCost: false },
    );

    expect('purchasePrice' in body).toBe(false);
    expect(body).toMatchObject({ sku: 'A1', name: 'Мило', retailPrice: 49.9 });
  });

  it('AC-12: showCost=true keeps purchasePrice', () => {
    const body = toNewProduct(
      { ...emptyProductForm, sku: 'A1', name: 'Мило', retailPrice: 10, purchasePrice: '30' },
      { showCost: true },
    );

    expect(body.purchasePrice).toBe(30);
  });
});

describe('productToFormValues', () => {
  it('AC-11: a product without purchasePrice gives no NaN in the form', () => {
    const { purchasePrice: _hidden, ...withoutCost } = makeProduct();

    const values = productToFormValues(withoutCost as Product);

    expect(values.purchasePrice).not.toBeNaN();
  });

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
    const rules = productFormRules('en');
    expect(rules.sku(' ')).toBe('Enter the SKU');
    expect(rules.sku('A1')).toBeNull();
    expect(rules.name('')).toBe('Enter the name');
    expect(rules.name('Мило')).toBeNull();
  });

  it('requires a non-negative price', () => {
    const rules = productFormRules('en');
    expect(rules.retailPrice('')).toBe('Enter the price');
    expect(rules.retailPrice(-1)).toBe('Enter the price');
    expect(rules.retailPrice(0)).toBeNull();
    expect(rules.retailPrice(49.9)).toBeNull();
  });

  it('Ukrainian texts word for word', () => {
    const rules = productFormRules('uk');
    expect(rules.sku(' ')).toBe('Вкажіть артикул');
    expect(rules.name('')).toBe('Вкажіть назву');
    expect(rules.retailPrice('')).toBe('Вкажіть ціну');
    expect(rules.retailPrice(-1)).toBe('Вкажіть ціну');
    expect(rules.retailPrice(10)).toBeNull();
  });
});
