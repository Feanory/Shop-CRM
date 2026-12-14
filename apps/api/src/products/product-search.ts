import type { Prisma } from '../generated/prisma/client.js';

export const PRODUCT_SORT_FIELDS = [
  'name',
  'sku',
  'brand',
  'category',
  'retailPrice',
  'purchasePrice',
  'stock',
  'createdAt',
] as const;
export type ProductSortField = (typeof PRODUCT_SORT_FIELDS)[number];

export const STOCK_FILTERS = ['all', 'in', 'low', 'out'] as const;
export type StockFilter = (typeof STOCK_FILTERS)[number];

export const PRODUCT_STATUSES = ['active', 'archived'] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export interface ProductListFilter {
  q?: string;
  brand?: string;
  category?: string;
  stock?: StockFilter;
  status?: ProductStatus;
}

/** One search word must match name, brand, sku, barcode or a scent note. */
function buildWordCondition(word: string): Prisma.ProductWhereInput {
  return {
    OR: [
      { name: { contains: word, mode: 'insensitive' } },
      { brand: { contains: word, mode: 'insensitive' } },
      { sku: { contains: word, mode: 'insensitive' } },
      { barcode: word },
      { scentNotes: { has: word.toLowerCase() } },
    ],
  };
}

/**
 * Builds the `where` filter for the product list.
 * `minStockField` is Prisma's reference to the minStock column, needed to compare two columns
 * for the "low stock" filter (`prisma.product.fields.minStock`).
 */
export function buildProductFilter(
  filter: ProductListFilter,
  minStockField?: Prisma.FieldRef<'Product', 'Int'>,
): Prisma.ProductWhereInput {
  const conditions: Prisma.ProductWhereInput[] = [{ isActive: filter.status !== 'archived' }];

  const text = filter.q?.trim();
  if (text) {
    const words = text.split(/\s+/);
    if (words.length === 1) {
      conditions.push(buildWordCondition(words[0]));
    } else {
      // Either every word matches somewhere, or the whole query is one multi-word scent note.
      conditions.push({
        OR: [{ AND: words.map(buildWordCondition) }, { scentNotes: { has: words.join(' ').toLowerCase() } }],
      });
    }
  }
  if (filter.brand) {
    conditions.push({ brand: filter.brand });
  }
  if (filter.category) {
    conditions.push({ category: filter.category });
  }
  if (filter.stock === 'in') {
    conditions.push({ stock: { gt: 0 } });
  }
  if (filter.stock === 'out') {
    conditions.push({ stock: { lte: 0 } });
  }
  if (filter.stock === 'low' && minStockField) {
    conditions.push({ stock: { gt: 0, lte: minStockField } });
  }

  if (conditions.length === 1) {
    return conditions[0];
  }
  return { AND: conditions };
}

/** Sort order for the product list. The id tie-breaker keeps pages stable. */
export function buildProductOrder(
  sort: ProductSortField = 'name',
  order: Prisma.SortOrder = 'asc',
): Prisma.ProductOrderByWithRelationInput[] {
  if (sort === 'brand' || sort === 'category') {
    return [{ [sort]: { sort: order, nulls: 'last' } }, { id: 'asc' }];
  }
  return [{ [sort]: order }, { id: 'asc' }];
}

/** Scent notes are stored trimmed and lower-case so search by note is case-insensitive. */
export function normalizeScentNotes(notes: string[] = []): string[] {
  return notes.map((note) => note.trim().toLowerCase()).filter((note) => note.length > 0);
}
