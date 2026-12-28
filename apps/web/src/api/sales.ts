import type {
  CreateSaleRequest,
  CreateSaleReturnRequest,
  Sale,
  SaleDetail,
  SaleListItem,
  SaleReturn,
  UpdateSaleChannelRequest,
} from '@crm/shared';
import { request } from './request';

export const createSale = (sale: CreateSaleRequest): Promise<Sale> =>
  request('/sales', { method: 'POST', body: JSON.stringify(sale) });

export const getSales = (date: string): Promise<SaleListItem[]> => request(`/sales?date=${date}`);

export const getSale = (id: number): Promise<SaleDetail> => request(`/sales/${id}`);

/** Corrects the channel for the reports; the amounts of the sale stay. */
export const updateSaleChannel = (id: number, body: UpdateSaleChannelRequest): Promise<SaleDetail> =>
  request(`/sales/${id}/channel`, { method: 'PATCH', body: JSON.stringify(body) });

export const createSaleReturn = (id: number, body: CreateSaleReturnRequest): Promise<SaleReturn> =>
  request(`/sales/${id}/returns`, { method: 'POST', body: JSON.stringify(body) });
