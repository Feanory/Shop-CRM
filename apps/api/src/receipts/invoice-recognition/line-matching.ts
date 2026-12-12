import type { Product } from '../../generated/prisma/client.js';

export type MatchedProduct = Product;

export type LineMatchStatus = 'memory' | 'check' | 'notFound';

export interface LineMatch<T = MatchedProduct> {
  status: LineMatchStatus;
  product: T | null;
  candidates: T[];
  /** The stored type translation for this line; absent when none is stored. */
  typeUk?: string;
}

const MAX_CANDIDATES = 5;

/** Trim, collapse whitespace runs and lower-case, so texts compare regardless of spacing and case. */
export const normalizeText = (value: string): string => value.trim().replace(/\s+/g, ' ').toLowerCase();

/** Turns the products found by name search (up to 6) into a match result. */
export const classifyFound = <T>(found: T[]): LineMatch<T> => {
  if (found.length === 0) {
    return { status: 'notFound', product: null, candidates: [] };
  }
  if (found.length === 1) {
    return { status: 'check', product: found[0], candidates: [] };
  }
  return { status: 'check', product: null, candidates: found.slice(0, MAX_CANDIDATES) };
};
