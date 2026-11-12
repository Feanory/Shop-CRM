import type { LowStockItem, Summary } from '../types/reports';
import { request } from './request';

/** Today's revenue, receipt count and top products. */
export function getSummary(): Promise<Summary> {
  return request('/reports/summary');
}

export function getLowStock(): Promise<LowStockItem[]> {
  return request('/reports/low-stock');
}
