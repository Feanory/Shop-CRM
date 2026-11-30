import type { PaymentMethod } from '@crm/shared';

/** Ukrainian text for a payment method. */
export const paymentMethodLabel = (method: PaymentMethod): string => {
  if (method === 'CARD') return 'Картка';
  return 'Готівка';
};
