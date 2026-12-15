import type { Language } from '@crm/shared';
import type { CartDiscount } from '../types/cart';
import { formatPercent } from './markup';
import { formatMoney } from './money';

/** The discount fields of a sale or a sale line in an API request. */
export interface DiscountFields {
  discount?: number;
  discountPercent?: number;
}

/**
 * The discount in hryvnias, for display. The real amount is calculated by the API.
 * A percent is rounded half up to kopecks, like the API does.
 */
export const discountAmount = (subtotal: number, discount: CartDiscount): number => {
  if (discount.mode === 'amount') {
    return discount.value;
  }
  const subtotalKopecks = Math.round(subtotal * 100);
  return Math.round((subtotalKopecks * discount.value) / 100) / 100;
};

/** Short label of a discount, e.g. "10%" or "15,00 грн". */
export const formatDiscount = (discount: CartDiscount, language: Language = 'uk'): string => {
  if (discount.mode === 'percent') {
    return `${discount.value}%`;
  }
  return formatMoney(discount.value, language);
};

/** Discount as a share of the sum before it, e.g. "10,0 %" (uk) or "10.0%" (en). Display only. */
export const formatDiscountShare = (
  discount: string | number,
  sumBefore: string | number,
  language: Language = 'uk',
): string => {
  const before = Number(sumBefore);
  if (before <= 0) {
    return '—';
  }
  return formatPercent((Number(discount) / before) * 100, language);
};

/** A percent must be 0–100; an amount must not exceed the sum. */
export const isDiscountValid = (subtotal: number, discount: CartDiscount): boolean => {
  if (discount.value < 0) {
    return false;
  }
  if (discount.mode === 'percent') {
    return discount.value <= 100;
  }
  return discount.value <= subtotal;
};

/** The discount fields of a sale request or a sale line; none when there is no discount. */
export const toSaleDiscount = (discount: CartDiscount | undefined): DiscountFields => {
  if (!discount || discount.value === 0) {
    return {};
  }
  if (discount.mode === 'percent') {
    return { discountPercent: discount.value };
  }
  return { discount: discount.value };
};
