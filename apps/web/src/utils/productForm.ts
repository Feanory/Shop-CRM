import type { NewProduct } from '../types/product';

/** Values of the "new product" form while the user is typing. */
export interface ProductFormValues {
  sku: string;
  name: string;
  barcode: string;
  brand: string;
  /** NumberInput gives '' while the field is empty. */
  retailPrice: number | string;
  scentNotes: string[];
}

export const emptyProductForm: ProductFormValues = {
  sku: '',
  name: '',
  barcode: '',
  brand: '',
  retailPrice: '',
  scentNotes: [],
};

/** Validation rules for useForm: each returns an error text, or null when the value is fine. */
export const productFormRules = {
  sku: (value: string) => (value.trim() ? null : 'Вкажіть артикул'),
  name: (value: string) => (value.trim() ? null : 'Вкажіть назву'),
  retailPrice: (value: number | string) => (value === '' || Number(value) < 0 ? 'Вкажіть ціну' : null),
};

/** Form values -> API body. Empty optional fields become null. */
export const toNewProduct = (values: ProductFormValues): NewProduct => ({
  sku: values.sku.trim(),
  name: values.name.trim(),
  barcode: values.barcode.trim() || null,
  brand: values.brand.trim() || null,
  retailPrice: Number(values.retailPrice),
  scentNotes: values.scentNotes.map((note) => note.trim()).filter((note) => note.length > 0),
});
