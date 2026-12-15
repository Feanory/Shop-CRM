import type { Language, Product } from '@crm/shared';
import { i18n } from '../i18n';
import type { NewProduct } from '../types/product';

/** Values of the product form while the user is typing. */
export interface ProductFormValues {
  sku: string;
  name: string;
  barcode: string;
  brand: string;
  category: string;
  /** NumberInput gives '' while the field is empty. */
  purchasePrice: number | string;
  retailPrice: number | string;
  minStock: number | string;
  scentNotes: string[];
}

export const emptyProductForm: ProductFormValues = {
  sku: '',
  name: '',
  barcode: '',
  brand: '',
  category: '',
  purchasePrice: '',
  retailPrice: '',
  minStock: 0,
  scentNotes: [],
};

/** Validation rules for useForm: each returns an error text, or null when the value is fine. */
export const productFormRules = (language: Language) => {
  const t = i18n.getFixedT(language);
  return {
    sku: (value: string) => (value.trim() ? null : t('products.form.skuRequired')),
    name: (value: string) => (value.trim() ? null : t('products.form.nameRequired')),
    retailPrice: (value: number | string) =>
      value === '' || Number(value) < 0 ? t('products.form.priceRequired') : null,
  };
};

/** Existing product -> form values for editing. Money comes as strings from the API. */
export const productToFormValues = (product: Product): ProductFormValues => ({
  sku: product.sku,
  name: product.name,
  barcode: product.barcode ?? '',
  brand: product.brand ?? '',
  category: product.category ?? '',
  purchasePrice: product.purchasePrice === undefined ? '' : Number(product.purchasePrice),
  retailPrice: Number(product.retailPrice),
  minStock: product.minStock,
  scentNotes: product.scentNotes,
});

/** Form values -> API body. Empty optional fields become null, empty numbers 0. */
export const toNewProduct = (values: ProductFormValues, options: { showCost?: boolean } = {}): NewProduct => {
  const showCost = options.showCost ?? true;
  const product: NewProduct = {
    sku: values.sku.trim(),
    name: values.name.trim(),
    barcode: values.barcode.trim() || null,
    brand: values.brand.trim() || null,
    category: values.category.trim() || null,
    retailPrice: Number(values.retailPrice),
    minStock: Number(values.minStock || 0),
    scentNotes: values.scentNotes.map((note) => note.trim()).filter((note) => note.length > 0),
  };
  if (showCost) {
    product.purchasePrice = Number(values.purchasePrice || 0);
  }
  return product;
};
