import { describe, expect, it } from 'vitest';
import { cleanBarcode, toImportedProduct, toMoney, type TorgsoftRow } from './torgsoft-row.js';

const row: TorgsoftRow = {
  title: 'BBW A Thousand Wishes 07744 sanitizers',
  barcode: '667559304029',
  retailPrice: 100,
  quantity: 13,
  costPrice: 47.3077,
};

describe('cleanBarcode', () => {
  it('strips the GS1 symbology prefix', () => {
    expect(cleanBarcode(']C1667556710212')).toBe('667556710212');
  });

  it('keeps leading zeros and non-numeric codes', () => {
    expect(cleanBarcode('0667559259008')).toBe('0667559259008');
    expect(cleanBarcode('SA071218669EE')).toBe('SA071218669EE');
  });

  it('returns null for empty values', () => {
    expect(cleanBarcode(null)).toBeNull();
    expect(cleanBarcode('  ')).toBeNull();
  });
});

describe('toMoney', () => {
  it('rounds to 2 decimals', () => {
    expect(toMoney(47.3077).toString()).toBe('47.31');
    expect(toMoney(154.3333).toString()).toBe('154.33');
    expect(toMoney(280).toFixed(2)).toBe('280.00');
  });
});

describe('toImportedProduct', () => {
  it('maps a Torgsoft row to product fields', () => {
    const product = toImportedProduct(row);

    expect(product).toMatchObject({
      sku: '07744',
      name: 'A Thousand Wishes sanitizers',
      brand: 'BBW',
      category: 'sanitizers',
      barcode: '667559304029',
      stock: 13,
    });
    expect(product.retailPrice.toString()).toBe('100');
    expect(product.purchasePrice.toString()).toBe('47.31');
  });

  it('rejects fractional or negative quantities', () => {
    expect(() => toImportedProduct({ ...row, quantity: 1.5 })).toThrow('Bad quantity');
    expect(() => toImportedProduct({ ...row, quantity: -1 })).toThrow('Bad quantity');
  });
});
