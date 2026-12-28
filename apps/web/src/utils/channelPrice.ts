import type { SalesChannel } from '@crm/shared';
import { toKopecks } from './returnAmount';

const ROUND_TO_KOPECKS = 500;

/** The surcharge that applies to a receipt: only Horoshop has one. 0 while the percent is not loaded. */
export const surchargeOf = (channel: SalesChannel, horoshopPercent: number | null): number =>
  channel === 'HOROSHOP' ? (horoshopPercent ?? 0) : 0;

/**
 * Price of one unit with the surcharge, for display; the API counts the real one the same way
 * (`automaticPrice` in apps/api/src/sales/channel-price.ts): rounded to the nearest 5 hryvnias,
 * halfway up, never below the base price, and not rounded without a surcharge.
 * Counted in whole kopecks and hundredths of a percent, so there is no float error.
 */
export const automaticPrice = (basePrice: string, surchargePercent: number): number => {
  if (surchargePercent === 0) {
    return Number(basePrice);
  }
  const base = toKopecks(basePrice);
  const share = 10_000 + Math.round(surchargePercent * 100);
  const step = ROUND_TO_KOPECKS * 10_000;
  const rounded = Math.floor((2 * base * share + step) / (2 * step)) * ROUND_TO_KOPECKS;
  return Math.max(rounded, base) / 100;
};
