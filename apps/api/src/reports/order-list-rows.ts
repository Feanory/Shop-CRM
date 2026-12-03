import type { OrderListItem } from '@crm/shared';
import { Prisma } from '../generated/prisma/client.js';

/** Brand, then name (Ukrainian collation); products without a brand go last. */
export const sortOrderItems = (items: OrderListItem[]) =>
  [...items].sort((a, b) => {
    if (a.brand === null && b.brand !== null) {
      return 1;
    }
    if (a.brand !== null && b.brand === null) {
      return -1;
    }
    if (a.brand !== null && b.brand !== null) {
      const byBrand = a.brand.localeCompare(b.brand, 'uk');
      if (byBrand !== 0) {
        return byBrand;
      }
    }
    return a.name.localeCompare(b.name, 'uk');
  });

/** order x purchase price as a money string; null when the price is 0. */
export const orderSum = (order: number, purchasePrice: Prisma.Decimal | string | number) => {
  const price = new Prisma.Decimal(purchasePrice);
  if (price.isZero()) {
    return null;
  }
  return price.times(order).toFixed(2);
};

/** Sum of the known item sums; null when none is known. */
export const orderTotal = (items: OrderListItem[]) => {
  let total: Prisma.Decimal | null = null;
  for (const item of items) {
    if (item.sum === null) {
      continue;
    }
    total = (total ?? new Prisma.Decimal(0)).plus(item.sum);
  }
  if (total === null) {
    return null;
  }
  return total.toFixed(2);
};
