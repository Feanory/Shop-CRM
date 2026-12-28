import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { createTestPrisma, truncateAllTables } from '../test/test-database.js';

describe('sale returns schema (PostgreSQL)', () => {
  let prisma: PrismaService;

  const createSaleWithItem = async (quantity: number) => {
    const product = await prisma.product.create({
      data: { sku: 'SOAP-1', name: 'Soap', retailPrice: '50.00', purchasePrice: '30.00', stock: 10 },
    });
    const sale = await prisma.sale.create({
      data: {
        subtotal: '150.00',
        total: '150.00',
        paymentMethod: 'CARD',
        items: { create: [{ productId: product.id, quantity, price: '50.00', basePrice: '50.00', unitCost: '30.00' }] },
      },
      include: { items: true },
    });
    return { product, sale, item: sale.items[0] };
  };

  beforeAll(async () => {
    prisma = createTestPrisma();
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await truncateAllTables(prisma);
  });

  it('applies all migrations: the return tables and columns exist', async () => {
    const tables = await prisma.$queryRaw<{ tablename: string }[]>`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public'
    `;
    const names = tables.map((row) => row.tablename);
    expect(names).toContain('SaleReturn');
    expect(names).toContain('SaleReturnItem');

    const columns = await prisma.$queryRaw<{ table_name: string; column_name: string }[]>`
      SELECT table_name, column_name FROM information_schema.columns
      WHERE table_schema = 'public'
        AND ((table_name = 'SaleItem' AND column_name = 'returnedQuantity')
          OR (table_name = 'StockMovement' AND column_name = 'returnId'))
    `;
    expect(columns).toHaveLength(2);
  });

  it('gives a new SaleItem returnedQuantity = 0', async () => {
    const { item } = await createSaleWithItem(3);

    const saved = await prisma.saleItem.findUniqueOrThrow({ where: { id: item.id } });
    expect(saved.returnedQuantity).toBe(0);
  });

  it('AC-10: rejects returnedQuantity above quantity on the CHECK constraint', async () => {
    const { item } = await createSaleWithItem(3);

    await expect(prisma.saleItem.update({ where: { id: item.id }, data: { returnedQuantity: 4 } })).rejects.toThrow(
      /check/i,
    );

    const saved = await prisma.saleItem.findUniqueOrThrow({ where: { id: item.id } });
    expect(saved.returnedQuantity).toBe(0);
  });

  it('AC-14: rejects a negative returnedQuantity on the CHECK constraint', async () => {
    const { item } = await createSaleWithItem(3);

    await expect(prisma.saleItem.update({ where: { id: item.id }, data: { returnedQuantity: -1 } })).rejects.toThrow(
      /check/i,
    );
  });

  it('allows returnedQuantity equal to quantity (boundary)', async () => {
    const { item } = await createSaleWithItem(3);

    const updated = await prisma.saleItem.update({ where: { id: item.id }, data: { returnedQuantity: 3 } });
    expect(updated.returnedQuantity).toBe(3);
  });

  it('stores a SaleReturn with items and a RETURN movement linked by returnId, money as Decimal', async () => {
    const { product, sale, item } = await createSaleWithItem(3);

    const created = await prisma.saleReturn.create({
      data: {
        saleId: sale.id,
        total: '50.00',
        paymentMethod: 'CARD',
        comment: 'Allergy',
        items: { create: [{ saleItemId: item.id, quantity: 1, amount: '50.00', unitCost: '30.00' }] },
        movements: {
          create: [
            { productId: product.id, type: 'RETURN', quantity: 1, unitCost: '30.00', saleId: sale.id, note: 'Allergy' },
          ],
        },
      },
    });

    const saved = await prisma.saleReturn.findUniqueOrThrow({
      where: { id: created.id },
      include: { items: true, movements: true },
    });
    expect(saved.fiscalStatus).toBe('PENDING');
    expect(saved.fiscalId).toBeNull();
    expect(saved.comment).toBe('Allergy');
    expect(saved.total.toFixed(2)).toBe('50.00');
    expect(saved.items).toHaveLength(1);
    expect(saved.items[0].saleItemId).toBe(item.id);
    expect(saved.items[0].quantity).toBe(1);
    expect(saved.items[0].amount.toFixed(2)).toBe('50.00');
    expect(saved.items[0].unitCost.toFixed(2)).toBe('30.00');
    expect(saved.movements).toHaveLength(1);
    expect(saved.movements[0]).toMatchObject({ type: 'RETURN', quantity: 1, saleId: sale.id, returnId: created.id });

    const movement = await prisma.stockMovement.findUniqueOrThrow({ where: { id: saved.movements[0].id } });
    expect(movement.returnId).toBe(created.id);
  });

  it('cascades SaleReturnItem rows when the SaleReturn is deleted', async () => {
    const { sale, item } = await createSaleWithItem(3);
    const created = await prisma.saleReturn.create({
      data: {
        saleId: sale.id,
        total: '50.00',
        paymentMethod: 'CARD',
        items: { create: [{ saleItemId: item.id, quantity: 1, amount: '50.00', unitCost: '30.00' }] },
      },
    });

    await prisma.saleReturn.delete({ where: { id: created.id } });

    expect(await prisma.saleReturnItem.count()).toBe(0);
  });
});
