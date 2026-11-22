import ExcelJS from 'exceljs';
import { Prisma } from '../generated/prisma/client.js';
import { parseTorgsoftDay } from './torgsoft-day.js';

/** One day of one store in the Torgsoft "trade report by sales results". */
export interface DailyTrade {
  revenue: Prisma.Decimal;
  /** Cost of the goods sold that day, at their receipt prices. */
  cost: Prisma.Decimal;
}

/**
 * Row 1 has store names over groups of four columns: revenue | cost | expenses | profit.
 * Data rows start with the day. Returns the days of the given store, keyed by ISO day.
 */
export async function readTradeReport(fileContent: ArrayBuffer, store: string): Promise<Map<string, DailyTrade>> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(fileContent);
  const sheet = workbook.worksheets[0];

  const revenueColumn = findStoreColumn(sheet.getRow(1), store);
  const days = new Map<string, DailyTrade>();
  sheet.eachRow((row) => {
    const day = parseTorgsoftDay(row.getCell(1).text);
    if (!day) {
      return;
    }
    days.set(day, {
      revenue: cellMoney(row.getCell(revenueColumn)),
      cost: cellMoney(row.getCell(revenueColumn + 1)),
    });
  });
  return days;
}

function findStoreColumn(headerRow: ExcelJS.Row, store: string): number {
  let found = 0;
  headerRow.eachCell((cell, column) => {
    if (!found && cell.text.trim() === store) {
      found = column;
    }
  });
  if (!found) {
    throw new Error(`Store "${store}" not found in the trade report header`);
  }
  return found;
}

function cellMoney(cell: ExcelJS.Cell): Prisma.Decimal {
  const value = Number(cell.value ?? 0);
  if (Number.isNaN(value)) {
    throw new Error(`Cell ${cell.address} is not a number: "${cell.text}"`);
  }
  return new Prisma.Decimal(String(value));
}
