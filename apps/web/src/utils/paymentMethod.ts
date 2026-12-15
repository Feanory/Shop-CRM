import type { Language, PaymentMethod } from '@crm/shared';
import { i18n } from '../i18n';

/** Text for a payment method in the given language. */
export const paymentMethodLabel = (method: PaymentMethod, language: Language): string => {
  const t = i18n.getFixedT(language);
  if (method === 'CARD') return t('paymentMethod.CARD');
  return t('paymentMethod.CASH');
};
