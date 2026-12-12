import { describe, expect, it } from 'vitest';
import { parseMoney, parseSalesReport } from './torgsoft-sales.js';

/** Builds a report row with values at the given 1-based columns. */
function row(values: Record<number, string>): string[] {
  const cells: string[] = [];
  for (const [column, value] of Object.entries(values)) {
    cells[Number(column) - 1] = value;
  }
  return Array.from(cells, (text) => text ?? '');
}

function saleRow(day: string, title: string, quantity: string, price: string, paid: string, document: string) {
  return row({ 1: day, 3: title, 6: quantity, 7: price, 9: price, 11: paid, 13: 'Покупатель', 15: document });
}

const header = [
  row({ 1: 'Реализация товара по магазину "Магазин 1"' }),
  row({ 1: 'с 01.09.2026 по 22.11.2026', 14: '22.11.2026' }),
  row({ 1: 'Продажа за наличные' }),
  row({ 1: 'Дата', 3: 'Товар', 6: 'Кол-во', 7: 'Цена', 11: 'Оплачено', 15: 'Документ' }),
];

function footer(total: string) {
  return [row({ 3: 'Итого:', 6: '3', 11: total }), row({ 2: 'Всего продаж:', 6: total })];
}

describe('parseSalesReport', () => {
  it('reads sale lines across pages and checks them against the report total', () => {
    const report = parseSalesReport([
      ...header,
      saleRow('01.09.2026', 'BBW Almond Croissant 09032 hand soap', '1', '310.00', '310.00', 'Чек №350'),
      row({ 10: 'стр. 1 из 2' }),
      saleRow('02.09.2026', 'BBW Laundry Day room spray 07599 home', '2', '300.00', '586.00', 'Чек №352'),
      ...footer('896.00'),
    ]);

    expect(report.store).toBe('Магазин 1');
    expect(report.reportedTotal.toFixed(2)).toBe('896.00');
    expect(report.lines).toHaveLength(2);
    expect(report.lines[1]).toMatchObject({ day: '2026-09-02', checkNumber: 352, sku: '07599', quantity: 2 });
    expect(report.lines[1].price.toFixed(2)).toBe('300.00');
    expect(report.lines[1].paid.toFixed(2)).toBe('586.00');
  });

  it('fails when the lines do not add up to the report total', () => {
    const rows = [
      ...header,
      saleRow('01.09.2026', 'BBW Soap 09032 hand soap', '1', '310', '310', 'Чек №1'),
      ...footer('300'),
    ];

    expect(() => parseSalesReport(rows)).toThrow('Lines add up to 310.00, but the report total is 300.00');
  });

  it('refuses documents other than checks', () => {
    const rows = [
      ...header,
      saleRow('01.09.2026', 'BBW Soap 09032 hand soap', '1', '310', '310', 'Возврат №5'),
      ...footer('310'),
    ];

    expect(() => parseSalesReport(rows)).toThrow('Unsupported document "Возврат №5" on 2026-09-01');
  });

  it('refuses fractional quantities', () => {
    const rows = [
      ...header,
      saleRow('01.09.2026', 'BBW Soap 09032 hand soap', '0.5', '310', '155', 'Чек №1'),
      ...footer('155'),
    ];

    expect(() => parseSalesReport(rows)).toThrow('Bad quantity "0.5"');
  });

  it('fails on a file that is not a sales report', () => {
    expect(() => parseSalesReport([row({ 1: 'Валовые доходы' })])).toThrow('store name not found');
    expect(() => parseSalesReport([header[0]])).toThrow('"Всего продаж:" not found');
  });
});

describe('parseMoney', () => {
  it('accepts dots, commas and thousand spaces', () => {
    expect(parseMoney('310.00').toFixed(2)).toBe('310.00');
    expect(parseMoney('11 249,00').toFixed(2)).toBe('11249.00');
  });

  it('rejects text', () => {
    expect(() => parseMoney('abc')).toThrow('Not a money amount: "abc"');
  });
});
