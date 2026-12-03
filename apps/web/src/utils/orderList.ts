import type { OrderListItem } from '@crm/shared';

/** One line per product for the supplier: "name (sku) — qty шт". No brand, no prices. */
export const orderListText = (items: OrderListItem[]): string =>
  items.map((item) => `${item.name} (${item.sku}) — ${item.order} шт`).join('\n');

const dayForms = new Intl.PluralRules('uk-UA');

export const daysText = (days: number): string => {
  const form = dayForms.select(days);
  if (form === 'one') {
    return `${days} день`;
  }
  if (form === 'few') {
    return `${days} дні`;
  }
  return `${days} днів`;
};

export const orderListTitle = ({ days, brand }: { days: number; brand: string | null }): string => {
  const title = `Запас на ${daysText(days)}`;
  if (brand) {
    return `${title} · ${brand}`;
  }
  return title;
};
