import type { StocktakeItem } from '@crm/shared';

/** Which lines the counting table shows. */
export type CountFilter = 'uncounted' | 'counted' | 'all';

export interface CountProgress {
  counted: number;
  total: number;
  /** 0..100, for a progress bar. */
  percent: number;
}

export interface ReviewTotals {
  shortageUnits: number;
  surplusUnits: number;
  /** At purchase price, for display. The real totals are calculated by the API on posting. */
  shortageCost: number;
  surplusCost: number;
  /** Lines with a difference. */
  differentLines: number;
  uncountedLines: number;
}

export const isCounted = (item: StocktakeItem): boolean => item.counted !== null;

export const countProgress = (items: StocktakeItem[]): CountProgress => {
  const counted = items.filter(isCounted).length;
  const total = items.length;
  let percent = 0;
  if (total > 0) {
    percent = Math.round((counted / total) * 100);
  }
  return { counted, total, percent };
};

export const filterLines = (items: StocktakeItem[], filter: CountFilter): StocktakeItem[] => {
  if (filter === 'counted') {
    return items.filter(isCounted);
  }
  if (filter === 'uncounted') {
    return items.filter((item) => !isCounted(item));
  }
  return items;
};

/** Counted minus expected: negative = missing, positive = extra; null when not counted. */
export const lineDifference = (item: StocktakeItem): number | null => {
  if (item.counted === null || item.expected === null) {
    return null;
  }
  return item.counted - item.expected;
};

/** Purchase price of one unit: stored on posting, the product's current one before. */
export const lineUnitCost = (item: StocktakeItem): number => Number(item.unitCost ?? item.product.purchasePrice);

/** Value of the difference at purchase price; 0 when not counted. */
export const lineDifferenceCost = (item: StocktakeItem): number => (lineDifference(item) ?? 0) * lineUnitCost(item);

export const reviewTotals = (items: StocktakeItem[]): ReviewTotals => {
  const totals: ReviewTotals = {
    shortageUnits: 0,
    surplusUnits: 0,
    shortageCost: 0,
    surplusCost: 0,
    differentLines: 0,
    uncountedLines: 0,
  };
  for (const item of items) {
    const difference = lineDifference(item);
    if (difference === null) {
      totals.uncountedLines += 1;
      continue;
    }
    if (difference < 0) {
      totals.shortageUnits -= difference;
      totals.shortageCost -= lineDifferenceCost(item);
      totals.differentLines += 1;
    }
    if (difference > 0) {
      totals.surplusUnits += difference;
      totals.surplusCost += lineDifferenceCost(item);
      totals.differentLines += 1;
    }
  }
  return totals;
};

/** Replaces the line of the same product, or adds it at the end. */
export const upsertLine = (items: StocktakeItem[], line: StocktakeItem): StocktakeItem[] => {
  const exists = items.some((item) => item.productId === line.productId);
  if (!exists) {
    return [...items, line];
  }
  return items.map((item) => (item.productId === line.productId ? line : item));
};

export const removeLine = (items: StocktakeItem[], productId: number): StocktakeItem[] =>
  items.filter((item) => item.productId !== productId);

/** Text of a signed difference: "+2", "−3", "0". */
export const formatDifference = (difference: number): string => {
  if (difference > 0) {
    return `+${difference}`;
  }
  if (difference < 0) {
    return `−${Math.abs(difference)}`;
  }
  return '0';
};
