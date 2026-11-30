import type { SaleDetailItem } from '@crm/shared';

/** Parses a money string like "146.67" into integer kopecks without float math. */
export const toKopecks = (value: string): number => {
  const negative = value.startsWith('-');
  let unsigned = value;
  if (negative) {
    unsigned = value.slice(1);
  }
  const [whole, fraction = ''] = unsigned.split('.');
  const kopecks = Number(whole) * 100 + Number(fraction.padEnd(2, '0').slice(0, 2));
  if (negative) {
    return -kopecks;
  }
  return kopecks;
};

const formatKopecks = (kopecks: number): string => {
  const whole = Math.floor(kopecks / 100);
  const fraction = String(kopecks % 100).padStart(2, '0');
  return `${whole}.${fraction}`;
};

// Round half up of amount * k / n, all integers (amount in kopecks).
const roundedShare = (amount: number, k: number, n: number): number =>
  Math.floor((2 * amount * k + n) / (2 * n));

const refundKopecks = (item: SaleDetailItem, quantity: number): number => {
  if (quantity <= 0) {
    return 0;
  }
  const amount = toKopecks(item.amount);
  const n = item.quantity;
  const r = item.returnedQuantity;
  return roundedShare(amount, r + quantity, n) - roundedShare(amount, r, n);
};

export const refundPreview = (item: SaleDetailItem, quantity: number): string =>
  formatKopecks(refundKopecks(item, quantity));

export const returnTotalPreview = (
  items: SaleDetailItem[],
  quantities: Record<number, number>,
): string => {
  let total = 0;
  for (const item of items) {
    total += refundKopecks(item, quantities[item.id] ?? 0);
  }
  return formatKopecks(total);
};
