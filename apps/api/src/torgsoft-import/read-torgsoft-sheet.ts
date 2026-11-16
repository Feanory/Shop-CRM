import ExcelJS from 'exceljs';
import type { TorgsoftRow } from './torgsoft-row.js';

/** Report columns: № | name | barcode | retail price | quantity | cost | wholesale price. */
const COLUMN = { number: 1, title: 2, barcode: 3, retailPrice: 4, quantity: 5, costPrice: 6 };

/** Reads the first sheet of a Torgsoft "stock state" export. Header and footer rows are skipped. */
export async function readTorgsoftSheet(fileContent: ArrayBuffer): Promise<TorgsoftRow[]> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(fileContent);
  const sheet = workbook.worksheets[0];

  const rows: TorgsoftRow[] = [];
  sheet.eachRow((row) => {
    // Data rows start with their position number; title, header and footer rows do not.
    if (typeof row.getCell(COLUMN.number).value !== 'number') {
      return;
    }
    rows.push({
      title: cellText(row.getCell(COLUMN.title)),
      barcode: cellText(row.getCell(COLUMN.barcode)) || null,
      retailPrice: cellNumber(row.getCell(COLUMN.retailPrice)),
      quantity: cellNumber(row.getCell(COLUMN.quantity)),
      costPrice: cellNumber(row.getCell(COLUMN.costPrice)),
    });
  });
  return rows;
}

function cellText(cell: ExcelJS.Cell): string {
  return cell.text.trim();
}

function cellNumber(cell: ExcelJS.Cell): number {
  const value = Number(cell.value ?? 0);
  if (Number.isNaN(value)) {
    throw new Error(`Cell ${cell.address} is not a number: "${cell.text}"`);
  }
  return value;
}
