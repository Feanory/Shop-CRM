import type { Prisma } from '../generated/prisma/client.js';

/**
 * Builds the `where` filter for the product list.
 * Without a query: all active products.
 * With a query: active products matching name, brand, SKU, exact barcode or a scent note.
 */
export function buildProductSearch(query?: string): Prisma.ProductWhereInput {
  const text = query?.trim();
  if (!text) {
    return { isActive: true };
  }

  return {
    isActive: true,
    OR: [
      { name: { contains: text, mode: 'insensitive' } },
      { brand: { contains: text, mode: 'insensitive' } },
      { sku: { contains: text, mode: 'insensitive' } },
      { barcode: text },
      { scentNotes: { has: text.toLowerCase() } },
    ],
  };
}

/** Scent notes are stored trimmed and lower-case so search by note is case-insensitive. */
export function normalizeScentNotes(notes: string[] = []): string[] {
  return notes.map((note) => note.trim().toLowerCase()).filter((note) => note.length > 0);
}
