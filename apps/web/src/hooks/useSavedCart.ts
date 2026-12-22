import { useRef, useState } from 'react';
import type { CartDiscount, CartLine } from '../types/cart';
import type { SavedCart } from '../types/savedCart';
import { kyivDay } from '../utils/date';
import { readDraft, removeDraft, toDraft, writeDraft, writeDraftIfAbsent } from '../utils/savedCart';

type Update<T> = T | ((previous: T) => T);

interface Receipt {
  cart: CartLine[];
  phone: string;
  discount: CartDiscount;
}

/** Proof of a payment in progress: the receipt as it stood, and whose it is. */
export interface PaymentTicket {
  userId: number;
  draft: SavedCart;
}

const NO_DISCOUNT: CartDiscount = { mode: 'percent', value: 0 };

const EMPTY_RECEIPT: Receipt = { cart: [], phone: '', discount: NO_DISCOUNT };

const resolve = <T>(update: Update<T>, previous: T): T => {
  if (typeof update === 'function') {
    return (update as (previous: T) => T)(previous);
  }
  return update;
};

/** The till receipt (cart, phone, discount) kept in the browser for each user. */
export const useSavedCart = (userId: number) => {
  const [initial] = useState(() => readDraft(userId));
  const [receipt, setReceipt] = useState<Receipt>(() => {
    if (initial === null) {
      return EMPTY_RECEIPT;
    }
    return { cart: initial.cart, phone: initial.phone, discount: initial.discount };
  });
  const [restored] = useState(initial !== null);

  // The latest receipt, so several changes in one event see each other.
  const latest = useRef<Receipt>(receipt);
  // The Kyiv day written with the draft; null while there is none.
  const storedDay = useRef<string | null>(initial === null ? null : initial.day);
  const paying = useRef(false);

  const show = (next: Receipt): void => {
    latest.current = next;
    setReceipt(next);
  };

  const save = (next: Receipt, day: string): void => {
    if (paying.current) {
      return;
    }
    if (next.cart.length === 0) {
      removeDraft(userId);
      storedDay.current = null;
      return;
    }
    writeDraft(userId, toDraft(next.cart, next.phone, next.discount, day));
    storedDay.current = day;
  };

  const change = (next: Receipt): void => {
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

  const clear = (): void => {
    show(EMPTY_RECEIPT);
    save(EMPTY_RECEIPT, kyivDay(new Date()));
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
    return { userId, draft: toDraft(current.cart, current.phone, current.discount, day) };
  };

  const finishPayment = (ticket: PaymentTicket, success: boolean): void => {
    paying.current = false;
    if (success) {
      storedDay.current = null;
      show(EMPTY_RECEIPT);
      return;
    }
    writeDraftIfAbsent(ticket.userId, ticket.draft);
    storedDay.current = ticket.draft.day;
  };

  return {
    cart: receipt.cart,
    phone: receipt.phone,
    discount: receipt.discount,
    restored,
    setCart,
    setPhone,
    setDiscount,
    clear,
    startPayment,
    finishPayment,
    applyRefresh,
  };
};
