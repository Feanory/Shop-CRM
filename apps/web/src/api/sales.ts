import type { CreateSaleRequest, Sale } from '@crm/shared';
import { request } from './request';

export const createSale = (sale: CreateSaleRequest): Promise<Sale> =>
  request('/sales', { method: 'POST', body: JSON.stringify(sale) });
