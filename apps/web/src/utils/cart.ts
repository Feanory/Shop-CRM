import type { CreateSaleItem, Product } from '@crm/shared';
import type { CartLine } from '../types/cart';

/** Adds one piece of the product: a new line, or +1 to the existing line. */
export function addToCart(cart: CartLine[], product: Product): CartLine[] {
  const alreadyInCart = cart.some((line) => line.product.id === product.id);
  if (!alreadyInCart) {
    return [...cart, { product, quantity: 1 }];
  }
  return cart.map((line) => (line.product.id === product.id ? { ...line, quantity: line.quantity + 1 } : line));
}

/** Changes the quantity by `delta` (+1 / -1). A line that drops to 0 is removed. */
export function changeQuantity(cart: CartLine[], productId: number, delta: number): CartLine[] {
  return cart
    .map((line) => (line.product.id === productId ? { ...line, quantity: line.quantity + delta } : line))
    .filter((line) => line.quantity > 0);
}

/** Price × quantity, for display. The real total is calculated by the API. */
export function lineTotal(line: CartLine): number {
  return Number(line.product.retailPrice) * line.quantity;
}

export function cartTotal(cart: CartLine[]): number {
  return cart.reduce((sum, line) => sum + lineTotal(line), 0);
}

/** Converts the cart into the `items` of a sale request. */
export function toSaleItems(cart: CartLine[]): CreateSaleItem[] {
  return cart.map((line) => ({ productId: line.product.id, quantity: line.quantity }));
}
