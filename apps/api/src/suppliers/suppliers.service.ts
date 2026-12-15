import { Injectable } from '@nestjs/common';
import { CodedException } from '../common/coded-exception.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateSupplierDto, UpdateSupplierDto, type SupplierStatus } from './suppliers.dto.js';

@Injectable()
export class SuppliersService {
  constructor(private readonly prisma: PrismaService) {}

  /** Suppliers by name. A store has a few dozen at most, so there is no paging. */
  list(status: SupplierStatus = 'active') {
    const where: Prisma.SupplierWhereInput = {};
    if (status === 'active') {
      where.isActive = true;
    }
    if (status === 'archived') {
      where.isActive = false;
    }
    return this.prisma.supplier.findMany({ where, orderBy: { name: 'asc' } });
  }

  async get(id: number) {
    const supplier = await this.prisma.supplier.findUnique({ where: { id } });
    if (!supplier) {
      throw new CodedException('SUPPLIER_NOT_FOUND', { id });
    }
    return supplier;
  }

  create(dto: CreateSupplierDto) {
    return this.prisma.supplier.create({ data: dto });
  }

  async update(id: number, dto: UpdateSupplierDto) {
    await this.get(id);
    return this.prisma.supplier.update({ where: { id }, data: dto });
  }
}
