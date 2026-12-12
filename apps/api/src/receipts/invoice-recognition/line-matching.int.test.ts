import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { createTestPrisma, truncateAllTables } from '../../test/test-database.js';
import { LineMatchingRepository } from './line-matching.repository.js';
import type { ParsedLine } from './recognition-response.js';

const line = (overrides: Partial<ParsedLine>): ParsedLine => ({
  image: 1,
  itemNo: null,
  scent: null,
  type: null,
  typeUk: null,
  quantity: 1,
  sum: '10.00',
  ...overrides,
});

describe('LineMatchingRepository (PostgreSQL)', () => {
  let prisma: PrismaService;
  let repository: LineMatchingRepository;
  let supplierId: number;
  let seq = 0;

  const addProduct = async (name: string, isActive = true) => {
    seq += 1;
    return prisma.product.create({ data: { sku: `SKU-${seq}`, name, retailPrice: '100.00', isActive } });
  };

  const matchOne = async (parsed: ParsedLine) => {
    const result = await repository.matchLines(supplierId, [parsed]);
    expect(result).toHaveLength(1);
    return result[0];
  };

  beforeAll(async () => {
    prisma = createTestPrisma();
    await prisma.onModuleInit();
    repository = new LineMatchingRepository(prisma);
  });

  afterAll(async () => {
    await prisma.onModuleDestroy();
  });

  beforeEach(async () => {
    await truncateAllTables(prisma);
    seq = 0;
    const supplier = await prisma.supplier.create({ data: { name: 'Bath & Body Works' } });
    supplierId = supplier.id;
  });

  it('AC-20: remembered Item No with an active product -> memory', async () => {
    const product = await addProduct('Антисептик Mahogany Teakwood');
    await prisma.supplierItemMatch.create({ data: { supplierId, itemNo: '028004921', productId: product.id } });

    const result = await matchOne(line({ itemNo: '028004921' }));

    expect(result.status).toBe('memory');
    expect(result.product).toEqual(expect.objectContaining({ id: product.id }));
    expect(result.candidates).toEqual([]);
  });

  it('AC-20: memory wins even when scent and type are missing', async () => {
    const product = await addProduct('Whatever');
    await prisma.supplierItemMatch.create({ data: { supplierId, itemNo: '1', productId: product.id } });

    const result = await matchOne(line({ itemNo: '1', scent: null, typeUk: null }));

    expect(result.status).toBe('memory');
  });

  it('AC-20: memory is per supplier', async () => {
    const product = await addProduct('Антисептик Mahogany Teakwood');
    const other = await prisma.supplier.create({ data: { name: 'Other' } });
    await prisma.supplierItemMatch.create({
      data: { supplierId: other.id, itemNo: '028004921', productId: product.id },
    });

    const result = await matchOne(line({ itemNo: '028004921' }));

    expect(result.status).toBe('notFound');
  });

  it('AC-20: archived remembered product -> falls back to name search', async () => {
    const archived = await addProduct('Антисептик Mahogany Teakwood', false);
    const active = await addProduct('Антисептик Mahogany Teakwood 2');
    await prisma.supplierItemMatch.create({ data: { supplierId, itemNo: '028004921', productId: archived.id } });

    const result = await matchOne(
      line({ itemNo: '028004921', scent: 'Mahogany Teakwood', type: 'PocketBac Hand Sanitizer', typeUk: 'Антисептик' }),
    );

    expect(result.status).toBe('check');
    expect(result.product).toEqual(expect.objectContaining({ id: active.id }));
  });

  it('AC-20: archived remembered product and no other match -> notFound', async () => {
    const archived = await addProduct('Антисептик Mahogany Teakwood', false);
    await prisma.supplierItemMatch.create({ data: { supplierId, itemNo: '028004921', productId: archived.id } });

    const result = await matchOne(
      line({ itemNo: '028004921', scent: 'Mahogany Teakwood', type: 'PocketBac', typeUk: 'Антисептик' }),
    );

    expect(result.status).toBe('notFound');
  });

  it('AC-20: several lines are matched against memory together', async () => {
    const a = await addProduct('A');
    const b = await addProduct('B');
    await prisma.supplierItemMatch.createMany({
      data: [
        { supplierId, itemNo: '1', productId: a.id },
        { supplierId, itemNo: '2', productId: b.id },
      ],
    });

    const result = await repository.matchLines(supplierId, [
      line({ itemNo: '2' }),
      line({ itemNo: '1' }),
      line({ itemNo: '3' }),
    ]);

    expect(result.map((r) => r.status)).toEqual(['memory', 'memory', 'notFound']);
    expect(result[0].product).toEqual(expect.objectContaining({ id: b.id }));
    expect(result[1].product).toEqual(expect.objectContaining({ id: a.id }));
  });

  it('AC-21: single product containing scent and type translation -> check with product', async () => {
    const product = await addProduct('Антисептик Mahogany Teakwood');
    await addProduct('Гель Mahogany Teakwood');

    const result = await matchOne(
      line({ itemNo: '028004921', scent: 'Mahogany Teakwood', type: 'PocketBac Hand Sanitizer', typeUk: 'Антисептик' }),
    );

    expect(result.status).toBe('check');
    expect(result.product).toEqual(expect.objectContaining({ id: product.id }));
    expect(result.candidates).toEqual([]);
  });

  it('AC-21: double spaces and different case in the product name still match', async () => {
    const product = await addProduct('  АНТИСЕПТИК   mahogany   TEAKWOOD ');

    const result = await matchOne(line({ scent: 'Mahogany  Teakwood', type: 'x', typeUk: 'Антисептик' }));

    expect(result.status).toBe('check');
    expect(result.product).toEqual(expect.objectContaining({ id: product.id }));
  });

  it('AC-21: archived products are not suggested', async () => {
    await addProduct('Антисептик Mahogany Teakwood', false);

    const result = await matchOne(line({ scent: 'Mahogany Teakwood', type: 'x', typeUk: 'Антисептик' }));

    expect(result.status).toBe('notFound');
  });

  it('AC-21: 7 products with the same scent and different types -> the right one is found', async () => {
    const types = ['Гель', 'Крем', 'Лосьйон', 'Спрей', 'Мило', 'Свічка', 'Антисептик'];
    let target = 0;
    for (const type of types) {
      const created = await addProduct(`${type} Mahogany Teakwood`);
      if (type === 'Антисептик') {
        target = created.id;
      }
    }

    const result = await matchOne(line({ scent: 'Mahogany Teakwood', type: 'PocketBac', typeUk: 'Антисептик' }));

    expect(result.status).toBe('check');
    expect(result.product).toEqual(expect.objectContaining({ id: target }));
    expect(result.candidates).toEqual([]);
  });

  it('AC-22: two matches -> check with no product and both as candidates', async () => {
    const a = await addProduct('Антисептик Mahogany Teakwood');
    const b = await addProduct('Антисептик Mahogany Teakwood Mini');

    const result = await matchOne(line({ scent: 'Mahogany Teakwood', type: 'x', typeUk: 'Антисептик' }));

    expect(result.status).toBe('check');
    expect(result.product).toBeNull();
    expect(result.candidates.map((c) => c.id)).toEqual([a.id, b.id]);
  });

  it('AC-22: six matches -> check with the first 5 by name as candidates', async () => {
    for (const suffix of ['F', 'E', 'D', 'C', 'B', 'A']) {
      await addProduct(`Антисептик Mahogany Teakwood ${suffix}`);
    }

    const result = await matchOne(line({ scent: 'Mahogany Teakwood', type: 'x', typeUk: 'Антисептик' }));

    expect(result.status).toBe('check');
    expect(result.product).toBeNull();
    expect(result.candidates.map((c) => c.name)).toEqual([
      'Антисептик Mahogany Teakwood A',
      'Антисептик Mahogany Teakwood B',
      'Антисептик Mahogany Teakwood C',
      'Антисептик Mahogany Teakwood D',
      'Антисептик Mahogany Teakwood E',
    ]);
  });

  it('AC-23: no product contains scent and type -> notFound', async () => {
    await addProduct('Гель Mahogany Teakwood');

    const result = await matchOne(line({ scent: 'Mahogany Teakwood', type: 'x', typeUk: 'Антисептик' }));

    expect(result).toEqual(expect.objectContaining({ status: 'notFound', product: null, candidates: [] }));
  });

  it('AC-23: missing scent -> notFound without searching', async () => {
    await addProduct('Антисептик Mahogany Teakwood');

    const result = await matchOne(line({ scent: null, type: 'x', typeUk: 'Антисептик' }));

    expect(result.status).toBe('notFound');
  });

  it('AC-23: missing typeUk and no translation -> notFound without searching', async () => {
    await addProduct('Антисептик Mahogany Teakwood');

    const result = await matchOne(line({ scent: 'Mahogany Teakwood', type: 'x', typeUk: null }));

    expect(result.status).toBe('notFound');
  });

  it('AC-24: translation from memory beats the typeUk from Gemini', async () => {
    const product = await addProduct('Антисептик Mahogany Teakwood');
    await addProduct('Гель Mahogany Teakwood');
    await prisma.productTypeTranslation.create({ data: { source: 'pocketbac hand sanitizer', target: 'Антисептик' } });

    const result = await matchOne(
      line({ scent: 'Mahogany Teakwood', type: '  PocketBac   Hand Sanitizer ', typeUk: 'Гель' }),
    );

    expect(result.status).toBe('check');
    expect(result.product).toEqual(expect.objectContaining({ id: product.id }));
  });

  it('AC-24: translation from memory is used when Gemini gave no typeUk', async () => {
    const product = await addProduct('Антисептик Mahogany Teakwood');
    await prisma.productTypeTranslation.create({ data: { source: 'pocketbac hand sanitizer', target: 'Антисептик' } });

    const result = await matchOne(line({ scent: 'Mahogany Teakwood', type: 'PocketBac Hand Sanitizer', typeUk: null }));

    expect(result.product).toEqual(expect.objectContaining({ id: product.id }));
  });

  it('AC-24: without a stored translation the Gemini typeUk is used', async () => {
    const product = await addProduct('Гель Mahogany Teakwood');
    await prisma.productTypeTranslation.create({ data: { source: 'other type', target: 'Антисептик' } });

    const result = await matchOne(line({ scent: 'Mahogany Teakwood', type: 'Shower Gel', typeUk: 'Гель' }));

    expect(result.product).toEqual(expect.objectContaining({ id: product.id }));
  });

  it('LIKE wildcards in scent are matched literally', async () => {
    await addProduct('Антисептик Fresh 100% Cotton');
    await addProduct('Антисептик Fresh 100x Cotton');
    const underscore = await addProduct('Антисептик Sea_Breeze');
    await addProduct('Антисептик SeaXBreeze');

    const percent = await matchOne(line({ scent: 'Fresh 100% Cotton', type: 'x', typeUk: 'Антисептик' }));
    const under = await matchOne(line({ scent: 'Sea_Breeze', type: 'x', typeUk: 'Антисептик' }));
    const wildcardOnly = await matchOne(line({ scent: '%', type: 'x', typeUk: 'Антисептик' }));

    expect(percent.status).toBe('check');
    expect(percent.product).toEqual(expect.objectContaining({ name: 'Антисептик Fresh 100% Cotton' }));
    expect(under.product).toEqual(expect.objectContaining({ id: underscore.id }));
    expect(wildcardOnly.status).toBe('check');
    expect(wildcardOnly.product).toEqual(expect.objectContaining({ name: 'Антисептик Fresh 100% Cotton' }));
  });

  it('LIKE wildcards in typeUk are matched literally', async () => {
    await addProduct('Антисептик Rose');

    const result = await matchOne(line({ scent: 'Rose', type: 'x', typeUk: '%' }));

    expect(result.status).toBe('notFound');
  });
  describe('full product rows and typeUk', () => {
    const addFull = (name: string, brand: string) => {
      seq += 1;
      return prisma.product.create({
        data: { sku: `FULL-${seq}`, name, brand, retailPrice: '123.45', stock: 7, minStock: 2, isActive: true },
      });
    };

    it('AC-21: a single match carries the full product (retailPrice, stock, brand, isActive)', async () => {
      const seeded = await addFull('Антисептик Mahogany Teakwood', 'Bath & Body Works');

      const result = await matchOne(line({ scent: 'Mahogany Teakwood', type: 'x', typeUk: 'Антисептик' }));

      expect(result.product).toMatchObject({
        id: seeded.id,
        sku: seeded.sku,
        brand: 'Bath & Body Works',
        stock: 7,
        minStock: 2,
        isActive: true,
      });
      expect(String(result.product?.retailPrice)).toBe('123.45');
      expect(result.product).toHaveProperty('createdAt');
    });

    it('AC-20: a memory match carries the full product', async () => {
      const seeded = await addFull('Whatever', 'Brand');
      await prisma.supplierItemMatch.create({ data: { supplierId, itemNo: '9', productId: seeded.id } });

      const result = await matchOne(line({ itemNo: '9' }));

      expect(result.product).toMatchObject({ id: seeded.id, brand: 'Brand', stock: 7, isActive: true });
      expect(String(result.product?.retailPrice)).toBe('123.45');
    });

    it('AC-22: candidates carry the full products in name order', async () => {
      const b = await addFull('Антисептик Rose B', 'Brand');
      const a = await addFull('Антисептик Rose A', 'Brand');

      const result = await matchOne(line({ scent: 'Rose', type: 'x', typeUk: 'Антисептик' }));

      expect(result.candidates.map((c) => c.id)).toEqual([a.id, b.id]);
      for (const candidate of result.candidates) {
        expect(candidate).toMatchObject({ brand: 'Brand', stock: 7, isActive: true });
        expect(String(candidate.retailPrice)).toBe('123.45');
      }
    });

    it('AC-24: typeUk of the match is the stored translation when one exists', async () => {
      await addProduct('Антисептик Mahogany Teakwood');
      await prisma.productTypeTranslation.create({
        data: { source: 'pocketbac hand sanitizer', target: 'Антисептик' },
      });

      const result = await matchOne(
        line({ scent: 'Mahogany Teakwood', type: ' PocketBac  Hand Sanitizer', typeUk: 'Гель' }),
      );

      expect(result.typeUk).toBe('Антисептик');
    });

    it('AC-24: typeUk of the match is the stored translation also for a memory match', async () => {
      const product = await addProduct('Whatever');
      await prisma.supplierItemMatch.create({ data: { supplierId, itemNo: '5', productId: product.id } });
      await prisma.productTypeTranslation.create({ data: { source: 'pocketbac', target: 'Антисептик' } });

      const result = await matchOne(line({ itemNo: '5', type: 'PocketBac' }));

      expect(result.typeUk).toBe('Антисептик');
    });

    it('AC-24: typeUk of the match is null or absent when no translation is stored', async () => {
      await addProduct('Гель Mahogany Teakwood');

      const result = await matchOne(line({ scent: 'Mahogany Teakwood', type: 'Shower Gel', typeUk: 'Гель' }));

      expect(result.typeUk ?? null).toBeNull();
    });
  });
});
