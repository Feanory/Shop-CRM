import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { readTradeReport } from './read-trade-report.js';

async function tradeReportFile(rows: unknown[][]): Promise<ArrayBuffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Report');
  for (const row of rows) {
    sheet.addRow(row);
  }
  return (await workbook.xlsx.writeBuffer()) as ArrayBuffer;
}

const header = ['Период', 'Магазин 1', '', '', '', 'Магазин 2', '', '', '', 'Итого за день'];
const columns = ['Дата', 'Выторг', 'Стоимость по приходу за день', 'Затраты', 'Прибыль', 'Выторг', 'Стоимость'];

describe('readTradeReport', () => {
  it('reads revenue and cost per day for the given store', async () => {
    const file = await tradeReportFile([
      header,
      columns,
      ['01.10.2026', 11249, 6359, 0, 4890, 100, 60],
      ['02.10.2026', 0, 0, 0, 0, 0, 0],
      [92, 125534, 74531],
    ]);

    const days = await readTradeReport(file, 'Магазин 2');

    expect([...days.keys()]).toEqual(['2026-10-01', '2026-10-02']);
    expect(days.get('2026-10-01')!.revenue.toFixed(2)).toBe('100.00');
    expect(days.get('2026-10-01')!.cost.toFixed(2)).toBe('60.00');

    const firstStore = await readTradeReport(file, 'Магазин 1');
    expect(firstStore.get('2026-10-01')!.cost.toFixed(2)).toBe('6359.00');
  });

  it('fails when the store is not in the report', async () => {
    const file = await tradeReportFile([header, columns]);

    await expect(readTradeReport(file, 'Склад 7')).rejects.toThrow('Store "Склад 7" not found');
  });
});
