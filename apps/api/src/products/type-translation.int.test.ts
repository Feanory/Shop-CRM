import { ValidationPipe } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { ReceiptsService } from '../receipts/receipts.service.js';
import { createTestPrisma, truncateAllTables } from '../test/test-database.js';
import { UpdateProductDto } from './products.dto.js';
import { ProductsService } from './products.service.js';

describe('Type translation memory (PostgreSQL)', () => {
  let prisma: PrismaService;
  let products: ProductsService;

  const line = { type: 'PocketBac Hand Sanitizer', scent: 'Mahogany Teakwood' };
  const newProduct = (name: string, sku = 'PB-1') => ({ sku, name, retailPrice: 150 });

  beforeAll(async () => {
    prisma = createTestPrisma();
    await prisma.$connect();
    products = new ProductsService(prisma, new ReceiptsService(prisma));
  });

  beforeEach(async () => {
    await truncateAllTables(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('AC-26: creating «Санітайзер Mahogany Teakwood» remembers "pocketbac hand sanitizer" -> «Санітайзер»', async () => {
    const created = await products.create({ ...newProduct('Санітайзер Mahogany Teakwood'), invoiceLine: line });

    expect(created.name).toBe('Санітайзер Mahogany Teakwood');
    const rows = await prisma.productTypeTranslation.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ source: 'pocketbac hand sanitizer', target: 'Санітайзер' });
  });

  it('AC-26: a new translation replaces the previous one for the same type', async () => {
    await products.create({ ...newProduct('Антисептик Mahogany Teakwood'), invoiceLine: line });
    await products.create({ ...newProduct('Санітайзер Mahogany Teakwood', 'PB-2'), invoiceLine: line });

    const rows = await prisma.productTypeTranslation.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ source: 'pocketbac hand sanitizer', target: 'Санітайзер' });
  });

  it('AC-26: a name that does not end with the scent leaves the memory empty but still creates the product', async () => {
    await products.create({ ...newProduct('Санітайзер для рук'), invoiceLine: line });

    expect(await prisma.product.count()).toBe(1);
    expect(await prisma.productTypeTranslation.count()).toBe(0);
  });

  it('AC-26: a name that is only the scent leaves the memory empty', async () => {
    await products.create({ ...newProduct('Mahogany Teakwood'), invoiceLine: line });

    expect(await prisma.productTypeTranslation.count()).toBe(0);
  });

  it('AC-35: product and translation are written in one transaction: a failing product leaves no translation', async () => {
    await products.create({ ...newProduct('Перший Mahogany Teakwood'), invoiceLine: { ...line, type: 'First Type' } });

    // Same sku: product.create fails on the unique constraint.
    await expect(
      products.create({ ...newProduct('Другий Mahogany Teakwood'), invoiceLine: { ...line, type: 'Second Type' } }),
    ).rejects.toThrow();

    const sources = (await prisma.productTypeTranslation.findMany()).map((row) => row.source);
    expect(sources).toEqual(['first type']);
    expect(await prisma.product.count()).toBe(1);
  });

  it('create without invoiceLine behaves as before and writes no translation', async () => {
    const created = await products.create(newProduct('Rose oil'));

    expect(created.name).toBe('Rose oil');
    expect(await prisma.productTypeTranslation.count()).toBe(0);
  });

  it('AC-26: PATCH with invoiceLine ignores the field: the whitelist drops it and nothing is remembered', async () => {
    const created = await products.create(newProduct('Санітайзер Mahogany Teakwood'));
    const pipe = new ValidationPipe({ whitelist: true, transform: true });

    const dto = (await pipe.transform(
      { name: 'Санітайзер Mahogany Teakwood 2', invoiceLine: line },
      { type: 'body', metatype: UpdateProductDto },
    )) as UpdateProductDto;
    const updated = await products.update(created.id, dto);

    expect(updated.name).toBe('Санітайзер Mahogany Teakwood 2');
    expect(await prisma.productTypeTranslation.count()).toBe(0);
  });
});
