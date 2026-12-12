import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { readTorgsoftSheet } from './read-torgsoft-sheet.js';

/** Builds an in-memory xlsx shaped like the Torgsoft export. */
async function buildExport(rows: unknown[][]): Promise<ArrayBuffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Лист1');
  sheet.addRow(["Состояние склада 'Магазин 1'"]);
  sheet.addRow(['Текущее состояние склада']);
  sheet.addRow(['№', 'Название товара', 'Штрих-код', 'Цена розничная', 'Количество', 'Себестоимость', 'Цена оптовая']);
  for (const row of rows) {
    sheet.addRow(row);
  }
  sheet.addRow([]);
  sheet.addRow([' Исполнитель:   06.11.2026 21:01:50']);
  const buffer = await workbook.xlsx.writeBuffer();
  return buffer as ArrayBuffer;
}

describe('readTorgsoftSheet', () => {
  it('reads data rows and skips header and footer', async () => {
    const file = await buildExport([
      [1, 'BBW A Thousand Wishes 07207 lotion', '667559286066', 490, 5, 256.4, 0],
      [2, 'VS Coco Mist 05009 mists', '0667559259008', 440, 1, 271, 0],
    ]);

    const rows = await readTorgsoftSheet(file);

    expect(rows).toEqual([
      {
        title: 'BBW A Thousand Wishes 07207 lotion',
        barcode: '667559286066',
        retailPrice: 490,
        quantity: 5,
        costPrice: 256.4,
      },
      { title: 'VS Coco Mist 05009 mists', barcode: '0667559259008', retailPrice: 440, quantity: 1, costPrice: 271 },
    ]);
  });

  it('returns null for a missing barcode', async () => {
    const file = await buildExport([[1, 'VS Coco Mist 05009 mists', null, 440, 1, 271, 0]]);

    const [row] = await readTorgsoftSheet(file);

    expect(row.barcode).toBeNull();
  });

  it('throws on a non-numeric price', async () => {
    const file = await buildExport([[1, 'VS Coco Mist 05009 mists', '1', 'abc', 1, 271, 0]]);

    await expect(readTorgsoftSheet(file)).rejects.toThrow('D4 is not a number');
  });
});
