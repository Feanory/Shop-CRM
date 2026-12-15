import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getLowStock, getStockValue } from '../../api/reports';
import { i18n } from '../../i18n';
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
    expect(screen.getByLabelText('Units in stock')).toHaveTextContent('6');
    expect(screen.getByLabelText('Stock at cost')).toHaveTextContent('400.00 UAH');
    expect(screen.getByLabelText('Stock at retail')).toHaveTextContent('700.00 UAH');
    expect(screen.getByLabelText('Potential profit')).toHaveTextContent('300.00 UAH');
    // (700 - 400) / 400
    expect(screen.getByLabelText('Average markup')).toHaveTextContent('75.0%');
    expect(screen.getByRole('row', { name: 'Total' })).toHaveTextContent('75.0%');
    expect(await screen.findByText('Крем')).toBeInTheDocument();
  });

  it('has the headings, the grouping control and the table columns in English', async () => {
    render(<StockReport />);
    await screen.findByText('BBW');

    expect(screen.getByRole('heading', { name: 'Stock value' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Running out' })).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Group stock by' })).toBeInTheDocument();
    for (const label of ['Group', 'Products', 'Units', 'At cost', 'At retail', 'Markup']) {
      expect(screen.getByRole('columnheader', { name: label })).toBeInTheDocument();
    }
    const row = screen.getByRole('row', { name: /BBW/ });
    expect(row).toHaveTextContent('300.00 UAH');
    expect(row).toHaveTextContent('500.00 UAH');
    expect(screen.queryByText('Склад порожній')).not.toBeInTheDocument();
  });

  it('says the stock is empty', async () => {
    vi.mocked(getStockValue).mockResolvedValue([]);
    render(<StockReport />);

    expect(await screen.findByText('The stock is empty')).toBeInTheDocument();
    expect(screen.queryByText('Склад порожній')).not.toBeInTheDocument();
  });

  it('groups by category on request', async () => {
    render(<StockReport />);
    await screen.findByText('BBW');

    await userEvent.click(screen.getByText('By category'));

    await vi.waitFor(() => expect(getStockValue).toHaveBeenLastCalledWith('category'));
  });

  it('renders in Ukrainian with Ukrainian money and markup', async () => {
    render(<StockReport />, { language: 'uk' });

    expect(await screen.findByText('BBW')).toBeInTheDocument();
    expect(screen.getByLabelText('Штук на складі')).toHaveTextContent('6');
    expect(screen.getByLabelText('Склад за собівартістю')).toHaveTextContent(/400,00 грн/);
    expect(screen.getByLabelText('Склад за роздрібом')).toHaveTextContent(/700,00 грн/);
    expect(screen.getByLabelText('Потенційний прибуток')).toHaveTextContent(/300,00 грн/);
    expect(screen.getByLabelText('Середня накрутка')).toHaveTextContent('75,0 %');
    expect(screen.getByRole('heading', { name: 'Вартість складу' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Закінчується' })).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Групування складу' })).toBeInTheDocument();
    for (const label of ['Група', 'Позицій', 'Штук', 'За собівартістю', 'За роздрібом', 'Накрутка']) {
      expect(screen.getByRole('columnheader', { name: label })).toBeInTheDocument();
    }
    expect(within(screen.getByRole('row', { name: 'Разом' })).getByText('75,0 %')).toBeInTheDocument();
  });

  it('says the stock is empty in Ukrainian', async () => {
    vi.mocked(getStockValue).mockResolvedValue([]);
    render(<StockReport />, { language: 'uk' });

    expect(await screen.findByText('Склад порожній')).toBeInTheDocument();
  });

  it('keeps the chosen grouping and does not reload when the language changes', async () => {
    render(<StockReport />);
    await screen.findByText('BBW');
    await userEvent.click(screen.getByText('By category'));
    await vi.waitFor(() => expect(getStockValue).toHaveBeenLastCalledWith('category'));
    await screen.findByText('Крем');
    const stockCalls = vi.mocked(getStockValue).mock.calls.length;
    const lowCalls = vi.mocked(getLowStock).mock.calls.length;

    await act(() => i18n.changeLanguage('uk'));

    expect(screen.getByRole('radio', { name: 'За категоріями' })).toBeChecked();
    expect(screen.getByLabelText('Склад за собівартістю')).toHaveTextContent(/400,00 грн/);
    expect(getStockValue).toHaveBeenCalledTimes(stockCalls);
    expect(getLowStock).toHaveBeenCalledTimes(lowCalls);
  });

  it('shows group names as stored', async () => {
    vi.mocked(getStockValue).mockResolvedValue([
      { group: '{{x}} $t(common.cancel) <b>', products: 1, units: 1, costValue: '1.00', retailValue: '2.00' },
    ]);
    render(<StockReport />);

    expect(await screen.findByText('{{x}} $t(common.cancel) <b>')).toBeInTheDocument();
  });
});
