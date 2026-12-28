import type { MovementType, OrderList } from '@crm/shared';
import type { Period } from '../utils/period';
import type {
  ChannelSales,
  DailySales,
  DeadStockRow,
  DiscountedLine,
  GroupSales,
  LowStockItem,
  MovementWithProduct,
  ReportGroup,
  StockValueRow,
  Summary,
} from '../types/reports';
import { request } from './request';

const periodParams = (period: Period) => new URLSearchParams({ from: period.from, to: period.to });

/** Revenue, receipt count and top products; today when no period is given. */
export const getSummary = (period?: Period): Promise<Summary> => {
  if (!period) {
    return request('/reports/summary');
  }
  return request(`/reports/summary?${periodParams(period)}`);
};

export const getLowStock = (): Promise<LowStockItem[]> => request('/reports/low-stock');

export const getSalesByDay = (period: Period): Promise<DailySales[]> =>
  request(`/reports/sales-by-day?${periodParams(period)}`);

export const getSalesByGroup = (period: Period, groupBy: ReportGroup): Promise<GroupSales[]> => {
  const params = periodParams(period);
  params.set('groupBy', groupBy);
  return request(`/reports/sales-by-group?${params}`);
};

export const getSalesByChannel = (period: Period): Promise<ChannelSales[]> =>
  request(`/reports/sales-by-channel?${periodParams(period)}`);

/** Sale lines sold with a discount in the period, newest first (up to 500). */
export const getDiscountedLines = (period: Period): Promise<DiscountedLine[]> =>
  request(`/reports/discounts?${periodParams(period)}`);

export const getStockValue = (groupBy: ReportGroup): Promise<StockValueRow[]> =>
  request(`/reports/stock-value?groupBy=${groupBy}`);

export const getDeadStock = (days: number): Promise<DeadStockRow[]> => request(`/reports/dead-stock?days=${days}`);

/** Order list for the supplier: stock for `days` days of sales, optionally one brand. */
export const getOrderList = (days: number, brand?: string): Promise<OrderList> => {
  const params = new URLSearchParams({ days: String(days) });
  if (brand) {
    params.set('brand', brand);
  }
  return request(`/reports/order-list?${params}`);
};

export const getMovementsJournal = (period: Period, type: MovementType | null): Promise<MovementWithProduct[]> => {
  const params = periodParams(period);
  if (type) {
    params.set('type', type);
  }
  return request(`/reports/movements?${params}`);
};
