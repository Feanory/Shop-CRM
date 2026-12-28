import type { SalesChannel } from '@crm/shared';
import type { CartDiscount, CartLine } from './cart';

/** The unfinished till receipt as kept in the browser, one per user. */
export interface SavedCart {
  version: 1;
  /** Kyiv day ("YYYY-MM-DD") of the last change to the receipt. */
  day: string;
  cart: CartLine[];
  phone: string;
  discount: CartDiscount;
  /** Missing in drafts saved before channels existed: an Instagram receipt. */
  channel?: SalesChannel;
  /** The Horoshop surcharge the prices were shown with; missing when it was not loaded. */
  surchargePercent?: number;
}

/** The till receipt on the screen. */
export interface TillReceipt {
  cart: CartLine[];
  phone: string;
  discount: CartDiscount;
  channel: SalesChannel;
  /** The Horoshop surcharge the prices are shown with; null while it is not known. */
  surchargePercent: number | null;
}
