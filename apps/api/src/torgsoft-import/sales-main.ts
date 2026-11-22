/**
 * One-off import of the Torgsoft "sales by store" report (.xls, XML Spreadsheet 2003) as sales history.
 * The optional trade report (.xlsx) gives daily cost for products that are no longer in the database.
 * Run it after the stock import. --dry-run reads the database but writes nothing.
 * Usage: npm run import:torgsoft-sales -w api -- <sales.xls> [--trade <trade.xlsx>] [--dry-run]
 */
import { readFile } from 'node:fs/promises';
import { PrismaPg } from '@prisma/adapter-pg';
import { config } from 'dotenv';
import { Prisma, PrismaClient } from '../generated/prisma/client.js';
import { type CostedSaleLine, estimateUnitCosts } from './estimate-unit-costs.js';
import { importSales, loadProductCosts } from './import-sales.js';
import { type DailyTrade, readTradeReport } from './read-trade-report.js';
import { readXmlSpreadsheet } from './read-xml-spreadsheet.js';
import { groupChecks } from './torgsoft-checks.js';
import { parseSalesReport } from './torgsoft-sales.js';

// The .env file lives in the repo root; npm runs workspace scripts from apps/api.
config({ path: '../../.env', quiet: true });

const USAGE = 'Usage: npm run import:torgsoft-sales -w api -- <sales.xls> [--trade <trade.xlsx>] [--dry-run]';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const tradeFlag = args.indexOf('--trade');
let tradePath: string | undefined;
if (tradeFlag >= 0) {
  tradePath = args[tradeFlag + 1];
}
const salesPath = args.find((arg, index) => !arg.startsWith('--') && index !== tradeFlag + 1);
if (!salesPath || (tradeFlag >= 0 && !tradePath)) {
  console.error(USAGE);
  process.exit(1);
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('DATABASE_URL is not set');
  process.exit(1);
}

const report = parseSalesReport(readXmlSpreadsheet(await readFile(salesPath, 'utf8')));
console.log(
  `Parsed ${report.lines.length} lines for "${report.store}", total ${report.reportedTotal.toFixed(2)} UAH`,
);

let tradeDays = new Map<string, DailyTrade>();
if (tradePath) {
  const file = await readFile(tradePath);
  tradeDays = await readTradeReport(new Uint8Array(file).buffer, report.store);
  console.log(`Trade report: ${tradeDays.size} days`);
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
try {
  const productCosts = await loadProductCosts(prisma, [...new Set(report.lines.map((line) => line.sku))]);
  const lines = estimateUnitCosts(report.lines, productCosts, tradeDays);
  const checks = groupChecks(lines);
  printCostSummary(lines, tradeDays);
  console.log(`${checks.length} checks from ${checks[0]?.day} to ${checks.at(-1)?.day}`);

  if (dryRun) {
    console.log('Dry run: nothing written');
  } else {
    const result = await importSales(prisma, checks);
    console.log(
      `Created ${result.createdSales} sales and ${result.createdProducts} archived products, ` +
        `skipped ${result.skippedSales} sales imported before`,
    );
  }
} finally {
  await prisma.$disconnect();
}

/** How the cost was found, and how the estimate compares with Torgsoft on the days it covers. */
function printCostSummary(lines: CostedSaleLine[], tradeDays: Map<string, DailyTrade>) {
  const bySource = new Map<string, { lines: number; paid: Prisma.Decimal; cost: Prisma.Decimal }>();
  let coveredCost = new Prisma.Decimal(0);
  for (const line of lines) {
    const lineCost = line.unitCost.mul(line.quantity);
    const sum = bySource.get(line.costSource) ?? { lines: 0, paid: new Prisma.Decimal(0), cost: new Prisma.Decimal(0) };
    sum.lines += 1;
    sum.paid = sum.paid.add(line.paid);
    sum.cost = sum.cost.add(lineCost);
    bySource.set(line.costSource, sum);
    if (tradeDays.has(line.day)) {
      coveredCost = coveredCost.add(lineCost);
    }
  }

  console.table(
    [...bySource].map(([source, sum]) => ({
      source,
      lines: sum.lines,
      paid: sum.paid.toFixed(2),
      cost: sum.cost.toFixed(2),
    })),
  );

  if (tradeDays.size > 0) {
    let tradeCost = new Prisma.Decimal(0);
    for (const trade of tradeDays.values()) {
      tradeCost = tradeCost.add(trade.cost);
    }
    console.log(`Cost on trade report days: ${coveredCost.toFixed(2)} (Torgsoft: ${tradeCost.toFixed(2)})`);
  }
}
