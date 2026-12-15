import { TORGSOFT_IMPORT_NOTE } from '@crm/shared/system-notes';
import type { Prisma, PrismaClient } from '../generated/prisma/client.js';
import type { ImportedProduct } from './torgsoft-row.js';

/** Big imports run many inserts in one transaction; the default 5 s is not enough. */
const TRANSACTION_TIMEOUT_MS = 5 * 60 * 1000;

export interface SkippedProduct {
  sku: string;
  reason: string;
}

export interface ImportResult {
  created: number;
  skipped: SkippedProduct[];
}

/**
 * Creates the products with their opening stock as a RECEIPT movement.
 * All or nothing: one transaction. Products whose article or barcode already exists are skipped,
 * so the import can be re-run safely.
 */
export async function importProducts(prisma: PrismaClient, products: ImportedProduct[]): Promise<ImportResult> {
  assertUniqueSkus(products);

  const { newProducts, skipped } = await splitExisting(prisma, products);

  await prisma.$transaction(
    async (tx) => {
      for (const product of newProducts) {
        await tx.product.create({ data: toCreateData(product) });
      }
    },
    { timeout: TRANSACTION_TIMEOUT_MS },
  );

  return { created: newProducts.length, skipped };
}

function assertUniqueSkus(products: ImportedProduct[]) {
  const seen = new Set<string>();
  for (const product of products) {
    if (seen.has(product.sku)) {
      throw new Error(`Article ${product.sku} appears twice in the file`);
    }
    seen.add(product.sku);
  }
}

async function splitExisting(prisma: PrismaClient, products: ImportedProduct[]) {
  const barcodes: string[] = [];
  for (const product of products) {
    if (product.barcode) {
      barcodes.push(product.barcode);
    }
  }

  const existing = await prisma.product.findMany({
    where: { OR: [{ sku: { in: products.map((product) => product.sku) } }, { barcode: { in: barcodes } }] },
    select: { sku: true, barcode: true },
  });
  const existingSkus = new Set(existing.map((product) => product.sku));
  const existingBarcodes = new Set(existing.map((product) => product.barcode));

  const newProducts: ImportedProduct[] = [];
  const skipped: SkippedProduct[] = [];
  for (const product of products) {
    if (existingSkus.has(product.sku)) {
      skipped.push({ sku: product.sku, reason: 'article already exists' });
    } else if (product.barcode && existingBarcodes.has(product.barcode)) {
      skipped.push({ sku: product.sku, reason: `barcode ${product.barcode} already exists` });
    } else {
      newProducts.push(product);
    }
  }
  return { newProducts, skipped };
}

/** The product row plus, when there is stock, the movement that explains it. */
function toCreateData(product: ImportedProduct): Prisma.ProductCreateInput {
  const data: Prisma.ProductCreateInput = {
    sku: product.sku,
    name: product.name,
    brand: product.brand,
    category: product.category,
    barcode: product.barcode,
    retailPrice: product.retailPrice,
    purchasePrice: product.purchasePrice,
    stock: product.stock,
  };
  if (product.stock > 0) {
    data.movements = {
      create: { type: 'RECEIPT', quantity: product.stock, unitCost: product.purchasePrice, note: TORGSOFT_IMPORT_NOTE },
    };
  }
  return data;
}
