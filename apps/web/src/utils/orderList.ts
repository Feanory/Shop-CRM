import type { Language, OrderListItem } from '@crm/shared';
import { i18n } from '../i18n';

/**
 * One line per product for the supplier: "name (sku) — qty шт". No brand, no prices.
 * The line is built in code; only the unit comes from the dictionary, so names never go through i18next.
 */
export const orderListText = (items: OrderListItem[], language: Language = 'uk'): string => {
  const unit = i18n.getFixedT(language)('orderList.unit');
  return items.map((item) => `${item.name} (${item.sku}) — ${item.order} ${unit}`).join('\n');
};

/** "5 days" / "5 днів", the plural form comes from the dictionary. */
export const daysText = (days: number, language: Language = 'uk'): string =>
  i18n.getFixedT(language)('orderList.days', { count: days });

export const orderListTitle = (
  { days, brand }: { days: number; brand: string | null },
  language: Language = 'uk',
): string => {
  const title = i18n.getFixedT(language)('orderList.title', { days: daysText(days, language) });
  if (brand) {
    return `${title} · ${brand}`;
  }
  return title;
};
