import { Prisma } from '../generated/prisma/client.js';
import { parseProductTitle } from './parse-product-title.js';
import { parseTorgsoftDay } from './torgsoft-day.js';

/** One sold line of the Torgsoft "sales by store" report. */
export interface TorgsoftSaleLine {
  /** ISO day "2026-09-01"; the report has no time. */
  day: string;
  checkNumber: number;
  title: string;
  sku: string;
  quantity: number;
  /** Shelf price before discount. */
  price: Prisma.Decimal;
  /** What the customer paid for the whole line, after discount. */
  paid: Prisma.Decimal;
}

export interface TorgsoftSalesReport {
  store: string;
  lines: TorgsoftSaleLine[];
  /** "Всего продаж" from the report footer; the lines must add up to it. */
  reportedTotal: Prisma.Decimal;
}

/**
 * Report columns (1-based): date | – | product | … | quantity | price | discount % | discounted price | – |
 * paid | – | customer | – | document. Header rows repeat on every page and are skipped.
 */
const COLUMN = { day: 1, title: 3, quantity: 6, price: 7, paid: 11, document: 15 };
const FOOTER = { label: 2, value: 6 };

const STORE_PATTERN = /по магазину "(.+?)"/;
const CHECK_PATTERN = /^Чек №\s*(\d+)$/;
const TOTAL_LABEL = 'Всего продаж:';

export function parseSalesReport(rows: string[][]): TorgsoftSalesReport {
  const store = findStore(rows);
  const reportedTotal = findReportedTotal(rows);

  const lines: TorgsoftSaleLine[] = [];
  for (const row of rows) {
    const day = parseTorgsoftDay(cell(row, COLUMN.day));
    if (day) {
      lines.push(toLine(row, day));
    }
  }

  let sum = new Prisma.Decimal(0);
  for (const line of lines) {
    sum = sum.add(line.paid);
  }
  if (!sum.eq(reportedTotal)) {
    throw new Error(`Lines add up to ${sum.toFixed(2)}, but the report total is ${reportedTotal.toFixed(2)}`);
  }

  return { store, lines, reportedTotal };
}

function toLine(row: string[], day: string): TorgsoftSaleLine {
  const document = cell(row, COLUMN.document);
  const check = CHECK_PATTERN.exec(document);
  if (!check) {
    // Returns or other documents would need their own handling; refuse instead of guessing.
    throw new Error(`Unsupported document "${document}" on ${day}`);
  }

  const title = cell(row, COLUMN.title);
  const quantity = Number(cell(row, COLUMN.quantity));
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new Error(`Bad quantity "${cell(row, COLUMN.quantity)}" for "${title}" in ${document}`);
  }

  return {
    day,
    checkNumber: Number(check[1]),
    title,
    sku: parseProductTitle(title).sku,
    quantity,
    price: parseMoney(cell(row, COLUMN.price)),
    paid: parseMoney(cell(row, COLUMN.paid)),
  };
}

function findStore(rows: string[][]): string {
  for (const row of rows) {
    const match = STORE_PATTERN.exec(cell(row, 1));
    if (match) {
      return match[1];
    }
  }
  throw new Error('Not a Torgsoft sales report: store name not found');
}

function findReportedTotal(rows: string[][]): Prisma.Decimal {
  for (const row of rows) {
    if (cell(row, FOOTER.label) === TOTAL_LABEL) {
      return parseMoney(cell(row, FOOTER.value));
    }
  }
  throw new Error(`Not a Torgsoft sales report: "${TOTAL_LABEL}" not found`);
}

/** "11 249,00" or "310.00" -> Decimal. */
export function parseMoney(text: string): Prisma.Decimal {
  const clean = text.replace(/\s/g, '').replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(clean)) {
    throw new Error(`Not a money amount: "${text}"`);
  }
  return new Prisma.Decimal(clean);
}

/** Column is 1-based, like in the report. */
function cell(row: string[], column: number): string {
  return row[column - 1] ?? '';
}
