import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getSalesByDay, getSalesByGroup, getSummary } from '../../api/reports';
import { render } from '../../test/render';
import { notifyError } from '../../utils/notify';
import { SalesReport } from './SalesReport';

vi.mock('../../api/reports', () => ({ getSummary: vi.fn(), getSalesByDay: vi.fn(), getSalesByGroup: vi.fn() }));
vi.mock('../../utils/notify', () => ({ notifyError: vi.fn() }));

beforeEach(() => {
  vi.mocked(getSummary).mockReset().mockResolvedValue({
    from: '',
    to: '',
    revenue: '300.00',
    returns: '0.00',
    receipts: 3,
    topProducts: [{ productId: 1, name: 'Мило', quantity: 4 }],
  });
  vi.mocked(getSalesByDay).mockReset().mockResolvedValue([]);
  vi.mocked(getSalesByGroup)
    .mockReset()
    .mockResolvedValue([{ group: 'BBW', quantity: 3, discount: '0.00', revenue: '300.00', cost: '180.00', profit: '120.00' }]);
  vi.mocked(notifyError).mockReset();
});

describe('SalesReport', () => {
  it('shows key numbers, top products and sales by brand for the last 7 days', async () => {
    render(<SalesReport />);

    expect(await screen.findByLabelText('Виручка')).toHaveTextContent(/300,00 грн/);
    expect(screen.getByLabelText('Середній чек')).toHaveTextContent(/100,00 грн/);
    expect(screen.getByText('Мило')).toBeInTheDocument();
    expect(await screen.findByText('BBW')).toBeInTheDocument();
    expect(screen.getByRole('row', { name: 'Разом' })).toHaveTextContent(/120,00 грн/);
    // (300 - 180) / 180
    expect(screen.getByRole('row', { name: 'Разом' })).toHaveTextContent('66,7 %');
    expect(getSalesByGroup).toHaveBeenCalledWith(expect.objectContaining({ from: expect.any(String) }), 'brand');
  });

  it('shows revenue, cost and profit per day with totals', async () => {
    vi.mocked(getSalesByDay).mockResolvedValue([
      { day: '2026-11-20', receipts: 1, discount: '5.00', revenue: '100.00', cost: '60.00', profit: '40.00' },
      { day: '2026-11-21', receipts: 2, discount: '12.50', revenue: '200.00', cost: '120.00', profit: '80.00' },
    ]);
    render(<SalesReport />);

    const table = (await screen.findByText('20.11')).closest('table')!;
    expect(within(table).getByText('21.11')).toBeInTheDocument();
    const totals = within(table).getByRole('row', { name: 'Разом' });
    expect(totals).toHaveTextContent(/300,00 грн/);
    expect(totals).toHaveTextContent(/180,00 грн/);
    expect(totals).toHaveTextContent(/120,00 грн/);
    expect(totals).toHaveTextContent('66,7 %');
    expect(totals).toHaveTextContent(/17,50 грн/);
    expect(screen.getByLabelText('Середня накрутка')).toHaveTextContent('66,7 %');
  });

  it('reloads for another period and grouping', async () => {
    render(<SalesReport />);
    await screen.findByText('BBW');

    await userEvent.click(screen.getByText('Сьогодні'));
    await userEvent.click(screen.getByText('За категоріями'));

    await vi.waitFor(() => expect(getSalesByGroup).toHaveBeenLastCalledWith(expect.any(Object), 'category'));
    expect(getSummary).toHaveBeenCalledTimes(2);
  });

  it('reports a loading error', async () => {
    const error = new Error('HTTP 500');
    vi.mocked(getSummary).mockRejectedValue(error);
    render(<SalesReport />);

    await vi.waitFor(() => expect(notifyError).toHaveBeenCalledWith(error));
  });
});
