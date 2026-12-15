import type { OrderListItem } from '@crm/shared';
import type { CartDiscount } from '../types/cart';
import { formatDateTime, formatDay } from '../utils/date';
import { formatDiscount, formatDiscountShare } from '../utils/discount';
import { formatMarkup } from '../utils/markup';
import { formatAmount, formatMoney } from '../utils/money';
import { daysText, orderListText, orderListTitle } from '../utils/orderList';
import { useLanguage } from './useLanguage';

/** The formatters bound to the current language; components re-render when the language changes. */
export const useFormat = () => {
  const { language } = useLanguage();

  return {
    formatAmount: (value: string | number) => formatAmount(value, language),
    formatMoney: (value: string | number) => formatMoney(value, language),
    formatDateTime: (iso: string) => formatDateTime(iso, language),
    formatDay: (day: string) => formatDay(day, language),
    formatMarkup: (price: string | number | null | undefined, cost: string | number | null | undefined) =>
      formatMarkup(price, cost, language),
    formatDiscount: (discount: CartDiscount) => formatDiscount(discount, language),
    formatDiscountShare: (discount: string | number, sumBefore: string | number) =>
      formatDiscountShare(discount, sumBefore, language),
    daysText: (days: number) => daysText(days, language),
    orderListTitle: (list: { days: number; brand: string | null }) => orderListTitle(list, language),
    orderListText: (items: OrderListItem[]) => orderListText(items, language),
  };
};
