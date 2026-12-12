import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getLowStock, getStockValue } from '../../api/reports';
import { render } from '../../test/render';
import { StockReport } from './StockReport';

vi.mock('../../api/reports', () => ({ getStockValue: vi.fn(), getLowStock: vi.fn() }));
vi.mock('../../utils/notify', () => ({ notifyError: vi.fn() }));

beforeEach(() => {
  vi.mocked(getStockValue)
    .mockReset()
    .mockResolvedValue([
      { group: 'BBW', products: 2, units: 5, costValue: '300.00', retailValue: '500.00' },
      { group: 'VS', products: 1, units: 1, costValue: '100.00', retailValue: '200.00' },
    ]);
  vi.mocked(getLowStock)
    .mockReset()
    .mockResolvedValue([{ id: 2, name: 'Крем', stock: 0, minStock: 2 }]);
});

describe('StockReport', () => {
  it('shows stock totals, value by brand and what is running out', async () => {
    render(<StockReport />);

    expect(await screen.findByText('BBW')).toBeInTheDocument();
    expect(screen.getByLabelText('Штук на складі')).toHaveTextContent('6');
    expect(screen.getByLabelText('Склад за собівартістю')).toHaveTextContent(/400,00 грн/);
    expect(screen.getByLabelText('Потенційний прибуток')).toHaveTextContent(/300,00 грн/);
    // (700 - 400) / 400
    expect(screen.getByLabelText('Середня накрутка')).toHaveTextContent('75,0 %');
    expect(screen.getByRole('row', { name: 'Разом' })).toHaveTextContent('75,0 %');
    expect(await screen.findByText('Крем')).toBeInTheDocument();
  });

  it('groups by category on request', async () => {
    render(<StockReport />);
    await screen.findByText('BBW');

    await userEvent.click(screen.getByText('За категоріями'));

    await vi.waitFor(() => expect(getStockValue).toHaveBeenLastCalledWith('category'));
  });
});
