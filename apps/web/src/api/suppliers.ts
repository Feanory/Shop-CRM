import type { Supplier, SupplierStatus } from '@crm/shared';
import type { NewSupplier } from '../types/supplier';
import { request } from './request';

export const getSuppliers = (status: SupplierStatus = 'active'): Promise<Supplier[]> =>
  request(`/suppliers?status=${status}`);

export const createSupplier = (supplier: NewSupplier): Promise<Supplier> =>
  request('/suppliers', { method: 'POST', body: JSON.stringify(supplier) });

export const updateSupplier = (id: number, changes: Partial<NewSupplier> & { isActive?: boolean }): Promise<Supplier> =>
  request(`/suppliers/${id}`, { method: 'PATCH', body: JSON.stringify(changes) });
