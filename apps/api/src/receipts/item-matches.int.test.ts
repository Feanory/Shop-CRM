import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { createTestPrisma, truncateAllTables } from '../test/test-database.js';
import { ReceiptsService } from './receipts.service.js';

describe('Receipt item matches (PostgreSQL)', () => {
  let prisma: PrismaService;
  let service: ReceiptsService;
  let supplierId: number;
  let productA: number;
  let productB: number;

  const line = (productId: number) => ({ productId, quantity: 2, unitCost: 10 });
  const matches = () => prisma.supplierItemMatch.findMany({ orderBy: { itemNo: 'asc' } });

  beforeAll(() => {
    prisma = createTestPrisma();
    service = new ReceiptsService(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await truncateAllTables(prisma);
    supplierId = (await prisma.supplier.create({ data: { name: 'Постачальник' } })).id;
    const product = (sku: string) =>
      prisma.product.create({ data: { sku, name: sku, retailPrice: '50.00', purchasePrice: '10.00', stock: 0 } });
    productA = (await product('A')).id;
    productB = (await product('B')).id;
  });

  it('AC-28: create saves the receipt and a pair per Item No for its supplier', async () => {
    const receipt = await service.create({
      supplierId,
      items: [line(productA), line(productB)],
      itemMatches: [
        { itemNo: '001', productId: productA },
        { itemNo: '002', productId: productA },
        { itemNo: '003', productId: productB },
      ],
    });

    expect(receipt.id).toBeGreaterThan(0);
    const saved = await matches();
    expect(saved.map((m) => [m.supplierId, m.itemNo, m.productId])).toEqual([
      [supplierId, '001', productA],
      [supplierId, '002', productA],
      [supplierId, '003', productB],
    ]);
  });

  it('AC-28: saving again with another product replaces the pair instead of adding one', async () => {
    const receipt = await service.create({
      supplierId,
      items: [line(productA)],
      itemMatches: [{ itemNo: '001', productId: productA }],
    });

    await service.update(receipt.id, {
      supplierId,
      items: [line(productB)],
      itemMatches: [{ itemNo: '001', productId: productB }],
    });

    const saved = await matches();
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ supplierId, itemNo: '001', productId: productB });
  });

  it('AC-28: a second receipt of the same supplier replaces the pair too', async () => {
    await service.create({
      supplierId,
      items: [line(productA)],
      itemMatches: [{ itemNo: '001', productId: productA }],
    });
    await service.create({
      supplierId,
      items: [line(productB)],
      itemMatches: [{ itemNo: '001', productId: productB }],
    });

    const saved = await matches();
    expect(saved).toHaveLength(1);
    expect(saved[0].productId).toBe(productB);
  });

  it('AC-28: update writes pairs for the supplier saved with the receipt', async () => {
    const other = await prisma.supplier.create({ data: { name: 'Інший' } });
    const receipt = await service.create({ supplierId, items: [line(productA)] });

    await service.update(receipt.id, {
      supplierId: other.id,
      items: [line(productA)],
      itemMatches: [{ itemNo: '001', productId: productA }],
    });

    expect((await matches()).map((m) => m.supplierId)).toEqual([other.id]);
  });

  it('AC-28: a receipt without a supplier saves no pairs', async () => {
    const receipt = await service.create({
      items: [line(productA)],
      itemMatches: [{ itemNo: '001', productId: productA }],
    });
    await service.update(receipt.id, {
      supplierId: null,
      items: [line(productA)],
      itemMatches: [{ itemNo: '001', productId: productA }],
    });

    expect(await prisma.receipt.count()).toBe(1);
    expect(await matches()).toEqual([]);
  });

  it('AC-28: a nonexistent product saves neither the receipt nor the pairs', async () => {
    await expect(
      service.create({
        supplierId,
        items: [line(productA), line(99999)],
        itemMatches: [
          { itemNo: '001', productId: productA },
          { itemNo: '002', productId: 99999 },
        ],
      }),
    ).rejects.toThrow();

    expect(await prisma.receipt.count()).toBe(0);
    expect(await matches()).toEqual([]);
  });

  it('AC-28: a database error while writing pairs rolls the receipt back', async () => {
    // 41 characters do not fit VarChar(40): the failure happens inside the transaction, after the receipt insert.
    await expect(
      service.create({
        supplierId,
        items: [line(productA)],
        itemMatches: [
          { itemNo: '001', productId: productA },
          { itemNo: 'x'.repeat(41), productId: productA },
        ],
      }),
    ).rejects.toThrow();

    expect(await prisma.receipt.count()).toBe(0);
    expect(await prisma.receiptItem.count()).toBe(0);
    expect(await matches()).toEqual([]);
  });

  it('AC-28: a failed update keeps the old lines, header and pairs', async () => {
    const receipt = await service.create({
      supplierId,
      note: 'old',
      items: [line(productA)],
      itemMatches: [{ itemNo: '001', productId: productA }],
    });

    await expect(
      service.update(receipt.id, {
        supplierId,
        note: 'new',
        items: [line(productB)],
        itemMatches: [{ itemNo: 'x'.repeat(41), productId: productB }],
      }),
    ).rejects.toThrow();

    const after = await service.get(receipt.id);
    expect(after.note).toBe('old');
    expect(after.items.map((i) => i.productId)).toEqual([productA]);
    expect((await matches()).map((m) => [m.itemNo, m.productId])).toEqual([['001', productA]]);
  });

  it('without itemMatches the receipt is saved and the memory is untouched', async () => {
    await service.create({
      supplierId,
      items: [line(productA)],
      itemMatches: [{ itemNo: '001', productId: productA }],
    });

    await service.create({ supplierId, items: [line(productB)] });

    expect(await prisma.receipt.count()).toBe(2);
    const saved = await matches();
    expect(saved).toHaveLength(1);
    expect(saved[0].productId).toBe(productA);
  });
});
