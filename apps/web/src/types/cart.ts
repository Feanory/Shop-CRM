import type { Product } from '@crm/shared';

/** One product in the checkout cart. */
export interface CartLine {
  product: Product;
  quantity: number;
}
