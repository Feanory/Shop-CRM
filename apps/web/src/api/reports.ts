import type { LowStockItem, Summary } from '../types/reports';
import { request } from './request';

/** Today's revenue, receipt count and top products. */
export const getSummary = (): Promise<Summary> => request('/reports/summary');

export const getLowStock = (): Promise<LowStockItem[]> => request('/reports/low-stock');
