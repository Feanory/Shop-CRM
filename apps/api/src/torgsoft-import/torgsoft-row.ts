import { Prisma } from '../generated/prisma/client.js';
import { parseProductTitle } from './parse-product-title.js';

/** One data row of the Torgsoft "stock state" report. */
export interface TorgsoftRow {
  title: string;
  barcode: string | null;
  retailPrice: number;
  quantity: number;
  costPrice: number;
}

export interface ImportedProduct {
  sku: string;
  name: string;
  brand: string | null;
  category: string;
  barcode: string | null;
  retailPrice: Prisma.Decimal;
  purchasePrice: Prisma.Decimal;
  stock: number;
}

/** GS1-128 scanners prepend the symbology id "]C1"; it is not part of the code. */
const SYMBOLOGY_PREFIX = ']C1';

export function cleanBarcode(barcode: string | null): string | null {
  if (!barcode) {
    return null;
  }
  let clean = barcode.trim();
  if (clean.startsWith(SYMBOLOGY_PREFIX)) {
    clean = clean.slice(SYMBOLOGY_PREFIX.length);
  }
  if (!clean) {
    return null;
  }
  return clean;
}

/** Torgsoft cost is an average and can have 4 decimals (47.3077); the DB keeps 2. */
export function toMoney(value: number): Prisma.Decimal {
  return new Prisma.Decimal(String(value)).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

export function toImportedProduct(row: TorgsoftRow): ImportedProduct {
  if (!Number.isInteger(row.quantity) || row.quantity < 0) {
    throw new Error(`Bad quantity ${row.quantity} for "${row.title}"`);
  }

  const title = parseProductTitle(row.title);
  return {
    sku: title.sku,
    name: title.name,
    brand: title.brand,
    category: title.category,
    barcode: cleanBarcode(row.barcode),
    retailPrice: toMoney(row.retailPrice),
    purchasePrice: toMoney(row.costPrice),
    stock: row.quantity,
  };
}
