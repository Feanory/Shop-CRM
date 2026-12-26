import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { ReceiptsService } from '../receipts/receipts.service.js';
import { expectCoded } from '../test/expect-coded.js';
import { createTestPrisma, truncateAllTables } from '../test/test-database.js';
import { ProductsService } from './products.service.js';

// On real PostgreSQL: the shape of the unique-violation error comes from the pg driver adapter.
describe('Taken SKU and barcode (PostgreSQL)', () => {
  let prisma: PrismaService;
  let products: ProductsService;

  const soap = { sku: 'S-1', barcode: '4820000000011', name: 'Soap', retailPrice: 100 };
  const skuTaken = { sku: 'S-1', name: 'Soap' };
  const barcodeTaken = { barcode: '4820000000011', name: 'Soap' };

  beforeAll(async () => {
    prisma = createTestPrisma();
    await prisma.$connect();
    products = new ProductsService(prisma, new ReceiptsService(prisma));
  });

  beforeEach(async () => {
    await truncateAllTables(prisma);
    await products.create(soap);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('a new product with a taken SKU or barcode is refused and names the product that has it', async () => {
    await expectCoded(() => products.create({ ...soap, barcode: null, name: 'Cream' }), 'SKU_TAKEN', skuTaken);
    await expectCoded(() => products.create({ ...soap, sku: 'C-1', name: 'Cream' }), 'BARCODE_TAKEN', barcodeTaken);
    expect(await prisma.product.count()).toBe(1);
  });

  it('editing a product to a taken SKU or barcode is refused the same way', async () => {
    const cream = await products.create({ sku: 'C-1', name: 'Cream', retailPrice: 50 });

    await expectCoded(() => products.update(cream.id, { sku: 'S-1' }), 'SKU_TAKEN', skuTaken);
    await expectCoded(() => products.update(cream.id, { barcode: '4820000000011' }), 'BARCODE_TAKEN', barcodeTaken);
  });
});
