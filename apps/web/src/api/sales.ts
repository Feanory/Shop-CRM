import type {
  CreateSaleRequest,
  CreateSaleReturnRequest,
  Sale,
  SaleDetail,
  SaleListItem,
  SaleReturn,
} from '@crm/shared';
import { request } from './request';

export const createSale = (sale: CreateSaleRequest): Promise<Sale> =>
  request('/sales', { method: 'POST', body: JSON.stringify(sale) });

export const getSales = (date: string): Promise<SaleListItem[]> => request(`/sales?date=${date}`);

export const getSale = (id: number): Promise<SaleDetail> => request(`/sales/${id}`);

export const createSaleReturn = (id: number, body: CreateSaleReturnRequest): Promise<SaleReturn> =>
  request(`/sales/${id}/returns`, { method: 'POST', body: JSON.stringify(body) });
