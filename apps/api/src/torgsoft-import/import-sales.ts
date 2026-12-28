import { Prisma, type PrismaClient } from '../generated/prisma/client.js';
import type { CostedSaleLine } from './estimate-unit-costs.js';
import { parseProductTitle } from './parse-product-title.js';
import type { TorgsoftCheck } from './torgsoft-checks.js';

/** Big imports run many inserts in one transaction; the default 5 s is not enough. */
const TRANSACTION_TIMEOUT_MS = 5 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

export interface SalesImportResult {
  createdSales: number;
  skippedSales: number;
  createdProducts: number;
}

export function checkExternalId(checkNumber: number): string {
  return `torgsoft:${checkNumber}`;
}

/** Purchase prices of the products we already have. A zero price means "unknown", so it is left out. */
export async function loadProductCosts(prisma: PrismaClient, skus: string[]): Promise<Map<string, Prisma.Decimal>> {
  const products = await prisma.product.findMany({
    where: { sku: { in: skus } },
    select: { sku: true, purchasePrice: true },
  });
  const costs = new Map<string, Prisma.Decimal>();
  for (const product of products) {
    if (product.purchasePrice.gt(0)) {
      costs.set(product.sku, product.purchasePrice);
    }
  }
  return costs;
}

/**
 * Saves Torgsoft checks as sales. All or nothing: one transaction.
 * - Stock is not touched and no StockMovement is written: the stock import already counts these sales.
 * - Products sold out before the stock import are created archived, with zero stock and unknown cost.
 * - Checks imported before (same externalId) are skipped, so the import can be re-run.
 */
export async function importSales(
  prisma: PrismaClient,
  checks: TorgsoftCheck<CostedSaleLine>[],
): Promise<SalesImportResult> {
  const existingSales = await prisma.sale.findMany({
    where: { externalId: { in: checks.map((check) => checkExternalId(check.checkNumber)) } },
    select: { externalId: true },
  });
  const existingIds = new Set(existingSales.map((sale) => sale.externalId));
  const newChecks = checks.filter((check) => !existingIds.has(checkExternalId(check.checkNumber)));

  const lastLineBySku = new Map<string, CostedSaleLine>();
  for (const check of newChecks) {
    for (const line of check.lines) {
      lastLineBySku.set(line.sku, line);
    }
  }
  const existingProducts = await prisma.product.findMany({
    where: { sku: { in: [...lastLineBySku.keys()] } },
    select: { id: true, sku: true },
  });
  const productIds = new Map(existingProducts.map((product) => [product.sku, product.id]));

  let createdProducts = 0;
  await prisma.$transaction(
    async (tx) => {
      for (const [sku, line] of lastLineBySku) {
        if (!productIds.has(sku)) {
          const product = await tx.product.create({ data: archivedProduct(line) });
          productIds.set(sku, product.id);
          createdProducts += 1;
        }
      }

      let previousDay = '';
      let indexInDay = 0;
      for (const check of newChecks) {
        if (check.day === previousDay) {
          indexInDay += 1;
        } else {
          previousDay = check.day;
          indexInDay = 0;
        }
        await tx.sale.create({ data: saleData(check, productIds, indexInDay) });
      }
    },
    { timeout: TRANSACTION_TIMEOUT_MS },
  );

  return { createdSales: newChecks.length, skippedSales: checks.length - newChecks.length, createdProducts };
}

function archivedProduct(line: CostedSaleLine): Prisma.ProductCreateInput {
  const title = parseProductTitle(line.title);
  return {
    sku: title.sku,
    name: title.name,
    brand: title.brand,
    category: title.category,
    retailPrice: line.price,
    stock: 0,
    isActive: false,
  };
}

function saleData(
  check: TorgsoftCheck<CostedSaleLine>,
  productIds: Map<string, number>,
  indexInDay: number,
): Prisma.SaleUncheckedCreateInput {
  return {
    source: 'IMPORT',
    externalId: checkExternalId(check.checkNumber),
    subtotal: check.subtotal,
    discount: check.subtotal.sub(check.total),
    total: check.total,
    paymentMethod: 'CASH',
    fiscalStatus: 'SKIPPED',
    createdAt: saleTime(check.day, indexInDay),
    items: {
      create: check.lines.map((line) => ({
        productId: productIds.get(line.sku)!,
        quantity: line.quantity,
        price: line.price,
        basePrice: line.price,
        discount: line.price.mul(line.quantity).sub(line.paid),
        unitCost: line.unitCost,
      })),
    },
  };
}

/**
 * Torgsoft gives only the day. 10:00 UTC is 12:00 or 13:00 in Kyiv, inside the same local day all year.
 * Checks of one day are one minute apart so they keep their order.
 */
export function saleTime(day: string, indexInDay: number): Date {
  return new Date(new Date(`${day}T10:00:00Z`).getTime() + indexInDay * MINUTE_MS);
}
