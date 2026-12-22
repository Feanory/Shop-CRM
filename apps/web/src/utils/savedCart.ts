import type { Product } from '@crm/shared';
import type { CartDiscount, CartLine } from '../types/cart';
import type { SavedCart } from '../types/savedCart';
import { kyivDay } from './date';

// Same keys as COST_KEYS in apps/api/src/auth/cost-redaction.ts; a draft never keeps cost data.
const COST_KEYS = ['purchasePrice', 'unitCost', 'cost', 'profit', 'costValue', 'shortageCost', 'surplusCost'];

const storageKey = (userId: number): string => `crm.cart.${userId}`;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

const isDiscount = (value: unknown): boolean => {
  if (!isObject(value)) {
    return false;
  }
  if (value.mode !== 'percent' && value.mode !== 'amount') {
    return false;
  }
  return typeof value.value === 'number' && Number.isFinite(value.value) && value.value >= 0;
};

const isFiniteNumber = (value: unknown): boolean => typeof value === 'number' && Number.isFinite(value);

// The till reads these fields; the others (brand, category, barcode) are optional for a draft.
const isStoredProduct = (value: unknown): boolean => {
  if (!isObject(value)) {
    return false;
  }
  if (!isFiniteNumber(value.id) || !isFiniteNumber(value.stock)) {
    return false;
  }
  return typeof value.name === 'string' && typeof value.retailPrice === 'string' && typeof value.sku === 'string';
};

const isLine = (value: unknown): boolean => {
  if (!isObject(value) || !isStoredProduct(value.product)) {
    return false;
  }
  if (!Number.isInteger(value.quantity) || (value.quantity as number) <= 0) {
    return false;
  }
  return value.discount === undefined || isDiscount(value.discount);
};

const isSavedCart = (value: unknown): value is SavedCart => {
  if (!isObject(value) || value.version !== 1) {
    return false;
  }
  if (typeof value.day !== 'string' || typeof value.phone !== 'string') {
    return false;
  }
  if (!Array.isArray(value.cart) || value.cart.length === 0 || !value.cart.every(isLine)) {
    return false;
  }
  return isDiscount(value.discount);
};

export const toDraft = (cart: CartLine[], phone: string, discount: CartDiscount, day: string): SavedCart => {
  const lines = cart.map((line) => {
    const product: Record<string, unknown> = {};
    for (const [name, value] of Object.entries(line.product)) {
      if (!COST_KEYS.includes(name)) {
        product[name] = value;
      }
    }
    return { ...line, product: product as unknown as Product };
  });
  return { version: 1, day, cart: lines, phone, discount };
};

export const removeDraft = (userId: number): void => {
  try {
    window.localStorage.removeItem(storageKey(userId));
  } catch {
    // Blocked storage: nothing to remove.
  }
};

/** Today's draft of this user, or null (a stale or broken value is removed). */
export const readDraft = (userId: number, now: Date = new Date()): SavedCart | null => {
  let parsed: unknown;
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    if (raw === null) {
      return null;
    }
    parsed = JSON.parse(raw);
  } catch {
    removeDraft(userId);
    return null;
  }
  if (!isSavedCart(parsed) || parsed.day !== kyivDay(now)) {
    removeDraft(userId);
    return null;
  }
  return parsed;
};

export const writeDraft = (userId: number, draft: SavedCart): void => {
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(draft));
  } catch {
    // Blocked or full storage: the receipt just is not kept.
  }
};

/** Writes the draft only when the user has none; returns whether it wrote. */
export const writeDraftIfAbsent = (userId: number, draft: SavedCart): boolean => {
  try {
    if (window.localStorage.getItem(storageKey(userId)) !== null) {
      return false;
    }
    window.localStorage.setItem(storageKey(userId), JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
};
