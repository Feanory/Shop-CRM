import type { CreateSaleRequest } from '@crm/shared';
import type { CartDiscount } from '../types/cart';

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

/** The discount fields of a sale request; none when there is no discount. */
export const toSaleDiscount = (discount: CartDiscount): Pick<CreateSaleRequest, 'discount' | 'discountPercent'> => {
  if (discount.value === 0) {
    return {};
  }
  if (discount.mode === 'percent') {
    return { discountPercent: discount.value };
  }
  return { discount: discount.value };
};
