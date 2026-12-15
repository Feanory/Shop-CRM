import { beforeEach, describe, expect, it, vi } from 'vitest';
import { expectCoded } from '../test/expect-coded.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { SuppliersService } from './suppliers.service.js';

function createPrismaMock() {
  return {
    supplier: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  };
}

describe('SuppliersService', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let service: SuppliersService;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new SuppliersService(prisma as unknown as PrismaService);
  });

  it('list: returns active suppliers by name by default', async () => {
    prisma.supplier.findMany.mockResolvedValue([{ id: 1 }]);

    await expect(service.list()).resolves.toEqual([{ id: 1 }]);
    expect(prisma.supplier.findMany).toHaveBeenCalledWith({ where: { isActive: true }, orderBy: { name: 'asc' } });
  });

  it('list: can return archived or all suppliers', async () => {
    await service.list('archived');
    await service.list('all');

    expect(prisma.supplier.findMany.mock.calls[0][0].where).toEqual({ isActive: false });
    expect(prisma.supplier.findMany.mock.calls[1][0].where).toEqual({});
  });

  it('get: throws 404 when the supplier does not exist', async () => {
    prisma.supplier.findUnique.mockResolvedValue(null);

    await expectCoded(() => service.get(5), 'SUPPLIER_NOT_FOUND', { id: 5 });
  });

  it('create: stores the supplier', async () => {
    await service.create({ name: 'Аромат ТОВ', phone: '0501234567' });

    expect(prisma.supplier.create).toHaveBeenCalledWith({ data: { name: 'Аромат ТОВ', phone: '0501234567' } });
  });

  it('update: changes an existing supplier', async () => {
    prisma.supplier.findUnique.mockResolvedValue({ id: 1 });

    await service.update(1, { isActive: false });

    expect(prisma.supplier.update).toHaveBeenCalledWith({ where: { id: 1 }, data: { isActive: false } });
  });

  it('update: 404 for an unknown supplier', async () => {
    prisma.supplier.findUnique.mockResolvedValue(null);

    await expectCoded(() => service.update(1, { name: 'x' }), 'SUPPLIER_NOT_FOUND', { id: 1 });
    expect(prisma.supplier.update).not.toHaveBeenCalled();
  });
});
