import type { CreateSaleItem, Product } from '@crm/shared';
import type { CartDiscount, CartLine } from '../types/cart';
import { automaticPrice } from './channelPrice';
import { discountAmount, isDiscountValid, toSaleDiscount } from './discount';

/** Adds one piece of the product: a new line, or +1 to the existing line. */
export const addToCart = (cart: CartLine[], product: Product): CartLine[] => {
  const alreadyInCart = cart.some((line) => line.product.id === product.id);
  if (!alreadyInCart) {
    return [...cart, { product, quantity: 1 }];
  }
  return cart.map((line) => (line.product.id === product.id ? { ...line, quantity: line.quantity + 1 } : line));
};

/** Changes the quantity by `delta` (+1 / -1). A line that drops to 0 is removed. */
export const changeQuantity = (cart: CartLine[], productId: number, delta: number): CartLine[] =>
  cart
    .map((line) => (line.product.id === productId ? { ...line, quantity: line.quantity + delta } : line))
    .filter((line) => line.quantity > 0);

/** Sets (or replaces) the discount of one line. */
export const setLineDiscount = (cart: CartLine[], productId: number, discount: CartDiscount): CartLine[] =>
  cart.map((line) => (line.product.id === productId ? { ...line, discount } : line));

/** Sets the typed price of one unit; undefined returns the line to its automatic price. */
export const setLineUnitPrice = (cart: CartLine[], productId: number, unitPrice: number | undefined): CartLine[] =>
  cart.map((line) => (line.product.id === productId ? { ...line, unitPrice } : line));

/** Drops the typed prices, e.g. when the channel changes: they were meant for the other channel. */
export const clearUnitPrices = (cart: CartLine[]): CartLine[] =>
  cart.map((line) => ({ ...line, unitPrice: undefined }));

/** Price of one unit: typed by hand, or the base price with the surcharge of the channel (0 for Instagram). */
export const lineUnitPrice = (line: CartLine, surchargePercent: number): number =>
  line.unitPrice ?? automaticPrice(line.product.retailPrice, surchargePercent);

/** Unit price × quantity, before the line discount. */
export const lineSubtotal = (line: CartLine, surchargePercent: number): number =>
  lineUnitPrice(line, surchargePercent) * line.quantity;

/** False when the line discount is more than the line sum (or more than 100%). */
export const isLineDiscountValid = (line: CartLine, surchargePercent: number): boolean => {
  if (!line.discount) {
    return true;
  }
  return isDiscountValid(lineSubtotal(line, surchargePercent), line.discount);
};

/** The line discount in hryvnias; 0 while it is invalid. */
export const lineDiscount = (line: CartLine, surchargePercent: number): number => {
  if (!line.discount || !isLineDiscountValid(line, surchargePercent)) {
    return 0;
  }
  return discountAmount(lineSubtotal(line, surchargePercent), line.discount);
};

/** The line sum after its discount, for display. The real total is calculated by the API. */
export const lineTotal = (line: CartLine, surchargePercent: number): number =>
  lineSubtotal(line, surchargePercent) - lineDiscount(line, surchargePercent);

/** Sum of all lines after their discounts, before the receipt discount. */
export const cartTotal = (cart: CartLine[], surchargePercent: number): number =>
  cart.reduce((sum, line) => sum + lineTotal(line, surchargePercent), 0);

/** True when the cart asks for more pieces than the product has in stock. */
export const isShort = (line: CartLine): boolean => line.quantity > line.product.stock;

/** True if the receipt holds anything the seller could clear: a line, a phone or a discount. */
export const hasReceiptContent = (cart: CartLine[], phone: string, discount: CartDiscount): boolean =>
  cart.length > 0 || phone !== '' || discount.value !== 0;

export const hasInvalidLineDiscount = (cart: CartLine[], surchargePercent: number): boolean =>
  cart.some((line) => !isLineDiscountValid(line, surchargePercent));

/** Converts the cart into the `items` of a sale request. */
export const toSaleItems = (cart: CartLine[]): CreateSaleItem[] =>
  cart.map((line) => {
    const item: CreateSaleItem = {
      productId: line.product.id,
      quantity: line.quantity,
      basePrice: Number(line.product.retailPrice),
      ...toSaleDiscount(line.discount),
    };
    if (line.unitPrice !== undefined) {
      item.unitPrice = line.unitPrice;
    }
    return item;
  });
