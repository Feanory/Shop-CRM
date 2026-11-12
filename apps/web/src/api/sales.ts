import type { CreateSaleRequest, Sale } from '@crm/shared';
import { request } from './request';

export function createSale(sale: CreateSaleRequest): Promise<Sale> {
  return request('/sales', { method: 'POST', body: JSON.stringify(sale) });
}
