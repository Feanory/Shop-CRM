import type { SalesChannel } from '@crm/shared';
import { useEffect, useRef, useState } from 'react';
import type { CartDiscount, CartLine } from '../types/cart';
import type { SavedCart, TillReceipt } from '../types/savedCart';
import { clearUnitPrices } from '../utils/cart';
import { kyivDay } from '../utils/date';
import { readDraft, removeDraft, toDraft, writeDraft, writeDraftIfAbsent } from '../utils/savedCart';

type Update<T> = T | ((previous: T) => T);

/** Proof of a payment in progress: the receipt as it stood, and whose it is. */
export interface PaymentTicket {
  userId: number;
  draft: SavedCart;
}

const NO_DISCOUNT: CartDiscount = { mode: 'percent', value: 0 };

/** The percent is a store setting, not a part of the receipt, so it survives when the receipt is emptied. */
const emptyReceipt = (surchargePercent: number | null): TillReceipt => ({
  cart: [],
  phone: '',
  discount: NO_DISCOUNT,
  channel: 'INSTAGRAM',
  surchargePercent,
});

const resolve = <T>(update: Update<T>, previous: T): T => {
  if (typeof update === 'function') {
    return (update as (previous: T) => T)(previous);
  }
  return update;
};

/** The till receipt (cart, phone, discount, channel) kept in the browser for each user. */
export const useSavedCart = (userId: number) => {
  const [initial] = useState(() => readDraft(userId));
  const [receipt, setReceipt] = useState<TillReceipt>(() => {
    if (initial === null) {
      return emptyReceipt(null);
    }
    return {
      cart: initial.cart,
      phone: initial.phone,
      discount: initial.discount,
      channel: initial.channel ?? 'INSTAGRAM',
      surchargePercent: initial.surchargePercent ?? null,
    };
  });
  const [restored] = useState(initial !== null);

  // The latest receipt, so several changes in one event see each other.
  const latest = useRef<TillReceipt>(receipt);
  // The Kyiv day written with the draft; null while there is none.
  const storedDay = useRef<string | null>(initial === null ? null : initial.day);
  const paying = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const show = (next: TillReceipt): void => {
    latest.current = next;
    setReceipt(next);
  };

  const save = (next: TillReceipt, day: string): void => {
    if (paying.current) {
      return;
    }
    if (next.cart.length === 0) {
      removeDraft(userId);
      storedDay.current = null;
      return;
    }
    writeDraft(userId, toDraft(next, day));
    storedDay.current = day;
  };

  const change = (next: TillReceipt): void => {
    show(next);
    save(next, kyivDay(new Date()));
  };

  const setCart = (update: Update<CartLine[]>): void => {
    change({ ...latest.current, cart: resolve(update, latest.current.cart) });
  };

  const setPhone = (update: Update<string>): void => {
    change({ ...latest.current, phone: resolve(update, latest.current.phone) });
  };

  const setDiscount = (update: Update<CartDiscount>): void => {
    change({ ...latest.current, discount: resolve(update, latest.current.discount) });
  };

  /** Typed prices belong to the channel they were typed for, so a switch drops them. */
  const setChannel = (channel: SalesChannel): void => {
    change({ ...latest.current, channel, cart: clearUnitPrices(latest.current.cart) });
  };

  /** Shows the prices with this percent, without touching the day stamp: the user did not change the receipt. */
  const setSurchargePercent = (surchargePercent: number): void => {
    // A late answer to a closed till must not write its old receipt over a newer one.
    if (!mounted.current) {
      return;
    }
    const next = { ...latest.current, surchargePercent };
    show(next);
    if (next.cart.length > 0) {
      save(next, storedDay.current ?? kyivDay(new Date()));
    }
  };

  const clear = (): void => {
    const empty = emptyReceipt(latest.current.surchargePercent);
    show(empty);
    save(empty, kyivDay(new Date()));
  };

  const applyRefresh = (update: (cart: CartLine[]) => CartLine[]): void => {
    if (latest.current.cart.length === 0) {
      return;
    }
    const cart = update(latest.current.cart);
    if (cart.length === 0) {
      clear();
      return;
    }
    const next = { ...latest.current, cart };
    show(next);
    save(next, storedDay.current ?? kyivDay(new Date()));
  };

  const startPayment = (): PaymentTicket => {
    const current = latest.current;
    const day = storedDay.current ?? kyivDay(new Date());
    removeDraft(userId);
    paying.current = true;
    return { userId, draft: toDraft(current, day) };
  };

  const finishPayment = (ticket: PaymentTicket, success: boolean): void => {
    paying.current = false;
    if (success) {
      storedDay.current = null;
      show(emptyReceipt(latest.current.surchargePercent));
      return;
    }
    writeDraftIfAbsent(ticket.userId, ticket.draft);
    storedDay.current = ticket.draft.day;
  };

  return {
    cart: receipt.cart,
    phone: receipt.phone,
    discount: receipt.discount,
    channel: receipt.channel,
    surchargePercent: receipt.surchargePercent,
    restored,
    setCart,
    setPhone,
    setDiscount,
    setChannel,
    setSurchargePercent,
    clear,
    startPayment,
    finishPayment,
    applyRefresh,
  };
};
