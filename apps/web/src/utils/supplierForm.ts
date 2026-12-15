import type { Language, Supplier } from '@crm/shared';
import { i18n } from '../i18n';
import type { NewSupplier } from '../types/supplier';

/** Values of the supplier form while the user is typing. */
export interface SupplierFormValues {
  name: string;
  phone: string;
  email: string;
  note: string;
}

export const emptySupplierForm: SupplierFormValues = { name: '', phone: '', email: '', note: '' };

/** Validation rules for useForm: each returns an error text, or null when the value is fine. */
export const supplierFormRules = (language: Language) => {
  const t = i18n.getFixedT(language);
  return {
    name: (value: string) => (value.trim() ? null : t('suppliers.nameRequired')),
    email: (value: string) => {
      const email = value.trim();
      if (email && !email.includes('@')) {
        return t('suppliers.emailInvalid');
      }
      return null;
    },
  };
};

export const supplierToFormValues = (supplier: Supplier): SupplierFormValues => ({
  name: supplier.name,
  phone: supplier.phone ?? '',
  email: supplier.email ?? '',
  note: supplier.note ?? '',
});

/** Form values -> API body. Empty optional fields become null. */
export const toNewSupplier = (values: SupplierFormValues): NewSupplier => ({
  name: values.name.trim(),
  phone: values.phone.trim() || null,
  email: values.email.trim() || null,
  note: values.note.trim() || null,
});
