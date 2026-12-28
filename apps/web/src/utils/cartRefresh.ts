import type { Product } from '@crm/shared';
import { ApiError } from '../api/request';
import type { CartLine } from '../types/cart';
import { lineUnitPrice } from './cart';

export type ProductRefresh = { kind: 'ok'; product: Product } | { kind: 'missing' } | { kind: 'failed' };

export type PriceChange = { name: string; oldPrice: number; newPrice: number };

export type RefreshResult = {
  cart: CartLine[];
  priceChanges: PriceChange[];
  removed: string[];
  failed: string[];
};

/** The surcharge percent of the receipt before and after the refresh; 0 for Instagram. */
export type SurchargeChange = { before: number; after: number };

/** Puts fresh products into the receipt. Price changes compare the unit prices the lines show. */
export const applyRefresh = (
  cart: CartLine[],
  results: Record<number, ProductRefresh>,
  surcharge: SurchargeChange,
): RefreshResult => {
  const next: CartLine[] = [];
  const priceChanges: PriceChange[] = [];
  const removed: string[] = [];
  const failed: string[] = [];

  for (const line of cart) {
    const result = results[line.product.id];
    if (result?.kind === 'missing') {
      removed.push(line.product.name);
      continue;
    }
    if (result?.kind === 'failed') {
      failed.push(line.product.name);
    }
    const refreshed = result?.kind === 'ok' ? { ...line, product: result.product } : line;
    const oldPrice = lineUnitPrice(line, surcharge.before);
    const newPrice = lineUnitPrice(refreshed, surcharge.after);
    if (newPrice !== oldPrice) {
      priceChanges.push({ name: line.product.name, oldPrice, newPrice });
    }
    next.push(refreshed);
  }

  return { cart: next, priceChanges, removed, failed };
};

export const isNotFound = (error: unknown): boolean => error instanceof ApiError && error.status === 404;
