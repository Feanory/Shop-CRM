import type { Product } from '@crm/shared';

/** One product in the checkout cart. */
export interface CartLine {
  product: Product;
  quantity: number;
}

/** How the cashier enters a discount: percent of the sum, or hryvnias. */
export type DiscountMode = 'percent' | 'amount';

/** A discount as typed by the cashier; 0 means no discount. */
export interface CartDiscount {
  mode: DiscountMode;
  value: number;
}
