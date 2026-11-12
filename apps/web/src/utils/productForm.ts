import type { NewProduct } from '../types/product';

/** Reads the "new product" form. Empty optional fields become null. */
export function readProductForm(form: FormData): NewProduct {
  return {
    sku: text(form, 'sku'),
    name: text(form, 'name'),
    barcode: text(form, 'barcode') || null,
    brand: text(form, 'brand') || null,
    retailPrice: Number(text(form, 'retailPrice')),
    scentNotes: splitByComma(text(form, 'scentNotes')),
  };
}

/** "ваніль, амбра," -> ["ваніль", "амбра"] */
export function splitByComma(value: string): string[] {
  return value
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function text(form: FormData, field: string): string {
  return String(form.get(field) ?? '').trim();
}
