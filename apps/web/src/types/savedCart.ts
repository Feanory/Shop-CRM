import type { CartDiscount, CartLine } from './cart';

/** The unfinished till receipt as kept in the browser, one per user. */
export interface SavedCart {
  version: 1;
  /** Kyiv day ("YYYY-MM-DD") of the last change to the receipt. */
  day: string;
  cart: CartLine[];
  phone: string;
  discount: CartDiscount;
}
