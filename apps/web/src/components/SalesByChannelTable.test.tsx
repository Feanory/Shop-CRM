import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { render } from '../test/render';
import type { ChannelSales } from '../types/reports';
import { SalesByChannelTable } from './SalesByChannelTable';

const horoshop: ChannelSales = {
  channel: 'HOROSHOP',
  receipts: 1,
  discount: '55',
  surcharge: '100',
  returns: '522.5',
  revenue: '522.5',
  cost: '300',
  profit: '222.5',
};
/** Only a return in this period. */
const old: ChannelSales = {
  channel: null,
  receipts: 0,
  discount: '0',
  surcharge: '0',
  returns: '45',
  revenue: '-45',
  cost: '-30',
  profit: '-15',
};
const instagram: ChannelSales = { ...horoshop, channel: 'INSTAGRAM', receipts: 3, returns: '0', revenue: '300' };

const cells = (name: RegExp | string) =>
  [...screen.getByRole('row', { name }).querySelectorAll('td')].map((cell) => cell.textContent);

describe('SalesByChannelTable', () => {
  it('AC-15, AC-16, AC-17: averages are before returns, "—" without receipts, and the total is not an average of averages', () => {
    render(<SalesByChannelTable rows={[instagram, horoshop, old]} showCost />);

    expect(cells(/^Horoshop/)).toEqual([
      'Horoshop',
      '1',
      '1,045.00 UAH',
      '55.00 UAH',
      '100.00 UAH',
      '522.50 UAH',
      '522.50 UAH',
      '300.00 UAH',
      '222.50 UAH',
    ]);
    expect(cells(/^Not specified/).slice(0, 3)).toEqual(['Not specified', '0', '—']);
    // (300 + 1045 + 0) / 4 receipts
    expect(cells('Total').slice(0, 3)).toEqual(['Total', '4', '336.25 UAH']);
  });

  it('AC-18: a seller sees no cost and profit; the texts are in Ukrainian', () => {
    render(<SalesByChannelTable rows={[old]} showCost={false} />, { language: 'uk' });

    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent);
    expect(headers).toEqual(['Канал', 'Чеків', 'Середній чек', 'Знижки', 'Надбавка', 'Повернення', 'Виручка']);
    expect(screen.getByText('Не вказано')).toBeInTheDocument();
  });
});
