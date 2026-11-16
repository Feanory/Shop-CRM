import { beforeEach, describe, expect, it, vi } from 'vitest';
import { request } from './request';
import { createSupplier, getSuppliers, updateSupplier } from './suppliers';

vi.mock('./request', () => ({ request: vi.fn() }));

beforeEach(() => {
  vi.mocked(request).mockReset();
});

describe('suppliers api', () => {
  it('getSuppliers asks for active suppliers by default', () => {
    getSuppliers();
    getSuppliers('all');

    expect(request).toHaveBeenCalledWith('/suppliers?status=active');
    expect(request).toHaveBeenCalledWith('/suppliers?status=all');
  });

  it('createSupplier posts and updateSupplier patches JSON', () => {
    const supplier = { name: 'Аромат ТОВ', phone: null, email: null, note: null };

    createSupplier(supplier);
    updateSupplier(3, { isActive: false });

    expect(request).toHaveBeenCalledWith('/suppliers', { method: 'POST', body: JSON.stringify(supplier) });
    expect(request).toHaveBeenCalledWith('/suppliers/3', { method: 'PATCH', body: '{"isActive":false}' });
  });
});
