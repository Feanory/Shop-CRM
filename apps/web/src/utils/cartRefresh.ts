import type { Product } from '@crm/shared';
import { ApiError } from '../api/request';
import type { CartLine } from '../types/cart';

export type ProductRefresh = { kind: 'ok'; product: Product } | { kind: 'missing' } | { kind: 'failed' };

export type PriceChange = { name: string; oldPrice: string; newPrice: string };

export type RefreshResult = {
  cart: CartLine[];
  priceChanges: PriceChange[];
  removed: string[];
  failed: string[];
};

export const applyRefresh = (cart: CartLine[], results: Record<number, ProductRefresh>): RefreshResult => {
  const next: CartLine[] = [];
  const priceChanges: PriceChange[] = [];
  const removed: string[] = [];
  const failed: string[] = [];

  for (const line of cart) {
    const result = results[line.product.id];
    if (!result) {
      next.push(line);
      continue;
    }
    if (result.kind === 'missing') {
      removed.push(line.product.name);
      continue;
    }
    if (result.kind === 'failed') {
      failed.push(line.product.name);
      next.push(line);
      continue;
    }
    if (Number(result.product.retailPrice) !== Number(line.product.retailPrice)) {
      priceChanges.push({
        name: line.product.name,
        oldPrice: line.product.retailPrice,
        newPrice: result.product.retailPrice,
      });
    }
    next.push({ ...line, product: result.product });
  }

  return { cart: next, priceChanges, removed, failed };
};

export const isNotFound = (error: unknown): boolean => error instanceof ApiError && error.status === 404;
