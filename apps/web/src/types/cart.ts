import type { Product } from '@crm/shared';

/** One product in the checkout cart. */
export interface CartLine {
  product: Product;
  quantity: number;
  /** Price of one unit typed by hand; the automatic price of the channel when missing. */
  unitPrice?: number;
  /** Discount on this line only; none when missing. */
  discount?: CartDiscount;
}

/** How the cashier enters a discount: percent of the sum, or hryvnias. */
export type DiscountMode = 'percent' | 'amount';

/** A discount as typed by the cashier; 0 means no discount. */
export interface CartDiscount {
  mode: DiscountMode;
  value: number;
}
