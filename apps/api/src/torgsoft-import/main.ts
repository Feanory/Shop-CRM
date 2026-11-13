/**
 * One-off import of a Torgsoft "stock state" xlsx export into the products table.
 * Usage: npm run import:torgsoft -w api -- <path-to.xlsx> [--dry-run]
 */
import { readFile } from 'node:fs/promises';
import { PrismaPg } from '@prisma/adapter-pg';
import { config } from 'dotenv';
import { PrismaClient } from '../generated/prisma/client.js';
import { importProducts } from './import-products.js';
import { readTorgsoftSheet } from './read-torgsoft-sheet.js';
import { toImportedProduct } from './torgsoft-row.js';

// The .env file lives in the repo root; npm runs workspace scripts from apps/api.
config({ path: '../../.env', quiet: true });

const args = process.argv.slice(2);
const filePath = args.find((arg) => !arg.startsWith('--'));
const dryRun = args.includes('--dry-run');
if (!filePath) {
  console.error('Usage: npm run import:torgsoft -w api -- <path-to.xlsx> [--dry-run]');
  process.exit(1);
}

const file = await readFile(filePath);
const rows = await readTorgsoftSheet(new Uint8Array(file).buffer);
const products = rows.map(toImportedProduct);
console.log(`Parsed ${products.length} products from ${filePath}`);

if (dryRun) {
  const preview = products.slice(0, 20).map((product) => ({
    sku: product.sku,
    brand: product.brand,
    name: product.name,
    category: product.category,
    barcode: product.barcode,
    retail: product.retailPrice.toFixed(2),
    cost: product.purchasePrice.toFixed(2),
    stock: product.stock,
  }));
  console.table(preview);
  process.exit(0);
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('DATABASE_URL is not set');
  process.exit(1);
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
try {
  const result = await importProducts(prisma, products);
  console.log(`Created ${result.created} products, skipped ${result.skipped.length}`);
  for (const skipped of result.skipped) {
    console.log(`  skipped ${skipped.sku}: ${skipped.reason}`);
  }
} finally {
  await prisma.$disconnect();
}
