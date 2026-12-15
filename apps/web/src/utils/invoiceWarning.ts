import type { InvoiceWarning, Language } from '@crm/shared';
import { i18n } from '../i18n';

/** Text of a recognition warning in the given language. */
export const invoiceWarningText = (warning: InvoiceWarning, language: Language): string => {
  const t = i18n.getFixedT(language);
  if (warning.code === 'SUBTOTAL_MISMATCH') {
    return t('warnings.SUBTOTAL_MISMATCH', warning.params);
  }
  if (warning.code === 'DELIVERY_NOT_DISTRIBUTED') {
    return t('warnings.DELIVERY_NOT_DISTRIBUTED', warning.params);
  }
  const { tax, orderDiscount } = warning.params;
  if (tax !== null && orderDiscount !== null) {
    return t('warnings.EXTRAS_BOTH', { tax, orderDiscount });
  }
  if (tax !== null) {
    return t('warnings.EXTRAS_TAX', { tax });
  }
  return t('warnings.EXTRAS_DISCOUNT', { orderDiscount: orderDiscount ?? '' });
};
