import { describe, expect, it } from 'vitest';
import type { NewProduct } from '../types/product';
import type { PendingInvoiceLine } from '../types/receipt';
import { pendingLineToFormValues, toProductForPendingLine } from './pendingProduct';
import { emptyProductForm } from './productForm';

const line = (overrides: Partial<PendingInvoiceLine> = {}): PendingInvoiceLine =>
  ({
    key: 'p1',
    type: 'EDP',
    typeUk: 'Парфумована вода',
    scent: 'Rose',
    unitCost: '12.5',
    ...overrides,
  }) as PendingInvoiceLine;

describe('pendingLineToFormValues', () => {
  it('prefills name, brand and cost', () => {
    expect(pendingLineToFormValues(line(), 'Brand')).toEqual({
      ...emptyProductForm,
      name: 'Парфумована вода Rose',
      brand: 'Brand',
      purchasePrice: 12.5,
    });
  });

  it('leaves cost empty and skips missing name parts', () => {
    const values = pendingLineToFormValues(line({ typeUk: '', unitCost: null }), '');
    expect(values.name).toBe('Rose');
    expect(values.purchasePrice).toBe('');
  });
});

describe('toProductForPendingLine', () => {
  const product = { sku: 'A', name: 'N' } as NewProduct;

  it('adds the invoice line when type and scent are known', () => {
    expect(toProductForPendingLine(product, line()).invoiceLine).toEqual({ type: 'EDP', scent: 'Rose' });
  });

  it('does not touch the product otherwise', () => {
    expect(toProductForPendingLine(product, line({ scent: '' }))).toEqual(product);
  });
});
