import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getSalesByDay, getSalesByGroup, getSummary } from '../../api/reports';
import { CurrentUserProvider } from '../../auth/CurrentUserContext';
import { i18n } from '../../i18n';
import { render } from '../../test/render';
import { notifyError } from '../../utils/notify';
import { SalesReport } from './SalesReport';

vi.mock('../../api/reports', () => ({ getSummary: vi.fn(), getSalesByDay: vi.fn(), getSalesByGroup: vi.fn() }));
vi.mock('../../utils/notify', () => ({ notifyError: vi.fn() }));

const owner = { id: 1, name: 'Owner', login: 'owner', role: 'OWNER' as const };
const seller = { id: 2, name: 'Seller', login: 'seller', role: 'SELLER' as const };

const renderAs = (user: typeof owner | typeof seller, language: 'en' | 'uk' = 'en') =>
  render(
    <CurrentUserProvider user={user}>
      <SalesReport />
    </CurrentUserProvider>,
    { language },
  );

beforeEach(() => {
  vi.mocked(getSummary)
    .mockReset()
    .mockResolvedValue({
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
    .mockResolvedValue([
      { group: 'BBW', quantity: 3, discount: '0.00', revenue: '300.00', cost: '180.00', profit: '120.00' },
    ]);
  vi.mocked(notifyError).mockReset();
});

describe('SalesReport', () => {
  it('shows key numbers, top products and sales by brand for the last 7 days', async () => {
    renderAs(owner);

    expect(await screen.findByLabelText('Revenue')).toHaveTextContent(/300\.00 UAH/);
    expect(screen.getByLabelText('Average receipt')).toHaveTextContent(/100\.00 UAH/);
    expect(screen.getByText('Мило')).toBeInTheDocument();
    expect(await screen.findByText('BBW')).toBeInTheDocument();
    expect(screen.getByRole('row', { name: 'Total' })).toHaveTextContent(/120\.00 UAH/);
    // (300 - 180) / 180
    expect(screen.getByRole('row', { name: 'Total' })).toHaveTextContent('66.7%');
    expect(getSalesByGroup).toHaveBeenCalledWith(expect.objectContaining({ from: expect.any(String) }), 'brand');
  });

  it('shows revenue, cost and profit per day with totals', async () => {
    vi.mocked(getSalesByDay).mockResolvedValue([
      { day: '2026-11-20', receipts: 1, discount: '5.00', revenue: '100.00', cost: '60.00', profit: '40.00' },
      { day: '2026-11-21', receipts: 2, discount: '12.50', revenue: '200.00', cost: '120.00', profit: '80.00' },
    ]);
    renderAs(owner);

    const table = (await screen.findByText('20/11')).closest('table')!;
    expect(within(table).getByText('21/11')).toBeInTheDocument();
    const totals = within(table).getByRole('row', { name: 'Total' });
    expect(totals).toHaveTextContent(/300\.00 UAH/);
    expect(totals).toHaveTextContent(/180\.00 UAH/);
    expect(totals).toHaveTextContent(/120\.00 UAH/);
    expect(totals).toHaveTextContent('66.7%');
    expect(totals).toHaveTextContent(/17\.50 UAH/);
    expect(screen.getByLabelText('Average markup')).toHaveTextContent('66.7%');
  });

  it('reloads for another period and grouping', async () => {
    renderAs(owner);
    await screen.findByText('BBW');

    await userEvent.click(screen.getByText('Today'));
    await userEvent.click(screen.getByText('By category'));

    await vi.waitFor(() => expect(getSalesByGroup).toHaveBeenLastCalledWith(expect.any(Object), 'category'));
    expect(getSummary).toHaveBeenCalledTimes(2);
  });

  it('reports a loading error', async () => {
    const error = new Error('HTTP 500');
    vi.mocked(getSummary).mockRejectedValue(error);
    renderAs(owner);

    await vi.waitFor(() => expect(notifyError).toHaveBeenCalledWith(error));
  });
});

describe('SalesReport texts', () => {
  const ownerDays = [
    { day: '2026-11-20', receipts: 1, discount: '5.00', revenue: '100.00', cost: '60.00', profit: '40.00' },
    { day: '2026-11-21', receipts: 2, discount: '12.50', revenue: '200.00', cost: '120.00', profit: '80.00' },
  ];

  it('owner sees English headings, columns and notes', async () => {
    vi.mocked(getSalesByDay).mockResolvedValue(ownerDays);
    renderAs(owner);
    await screen.findByText('BBW');
    const dayTable = (await screen.findByText('20/11')).closest('table')!;

    expect(screen.getByRole('heading', { name: 'Revenue and profit by day' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Top products' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Sales by day' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Sales and profit' })).toBeInTheDocument();
    for (const name of ['Day', 'Receipts', 'Discounts', 'Revenue', 'Cost', 'Gross profit', 'Markup']) {
      expect(within(dayTable).getByRole('columnheader', { name })).toBeInTheDocument();
    }
    const groupTable = screen.getByText('BBW').closest('table')!;
    for (const name of ['Group', 'Sold, pcs', 'Discounts', 'Revenue', 'Cost', 'Gross profit', 'Markup']) {
      expect(within(groupTable).getByRole('columnheader', { name })).toBeInTheDocument();
    }
    expect(within(dayTable).getByText('Total')).toBeInTheDocument();
    expect(
      screen.getByText('Revenue is the amount paid after discounts; cost is the purchase price at the time of sale.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Revenue is after product discounts and the share of receipt discounts; cost is the purchase price at the time of sale.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Group sales by' })).toBeInTheDocument();
    expect(screen.getByText('By brand')).toBeInTheDocument();
    expect(screen.getByText('By category')).toBeInTheDocument();
    expect(screen.getByText('4 pcs')).toBeInTheDocument();
  });

  it('says so in English when there were no sales', async () => {
    vi.mocked(getSalesByGroup).mockResolvedValue([]);
    renderAs(owner);

    expect(await screen.findAllByText('No sales in this period')).not.toHaveLength(0);
  });

  it('owner sees everything in Ukrainian', async () => {
    vi.mocked(getSalesByDay).mockResolvedValue(ownerDays);
    renderAs(owner, 'uk');
    await screen.findByText('BBW');
    const dayTable = (await screen.findByText('20.11')).closest('table')!;

    expect(screen.getByRole('heading', { name: 'Виручка і прибуток по днях' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Топ товарів' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Продажі по днях' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Продажі та прибуток' })).toBeInTheDocument();
    for (const name of ['День', 'Чеків', 'Знижки', 'Виручка', 'Собівартість', 'Валовий прибуток', 'Накрутка']) {
      expect(within(dayTable).getByRole('columnheader', { name })).toBeInTheDocument();
    }
    const groupTable = screen.getByText('BBW').closest('table')!;
    for (const name of ['Група', 'Продано, шт.']) {
      expect(within(groupTable).getByRole('columnheader', { name })).toBeInTheDocument();
    }
    expect(screen.getByLabelText('Виручка')).toHaveTextContent(/300,00 грн/);
    expect(screen.getByLabelText('Повернення')).toBeInTheDocument();
    expect(screen.getByLabelText('Середній чек')).toHaveTextContent(/100,00 грн/);
    expect(screen.getByLabelText('Середня накрутка')).toHaveTextContent('66,7 %');
    expect(within(dayTable).getByRole('row', { name: 'Разом' })).toHaveTextContent(/300,00 грн/);
    expect(within(dayTable).getByRole('row', { name: 'Разом' })).toHaveTextContent('66,7 %');
    expect(screen.getByText('4 шт.')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Виручка — оплачена сума з урахуванням знижок; собівартість — закупівельна ціна на момент продажу.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Виручка — після знижок на товар і частки знижки на чек; собівартість — закупівельна ціна на момент продажу.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Групування продажів' })).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Період' })).toBeInTheDocument();
    expect(screen.getByText('За брендами')).toBeInTheDocument();
  });

  it('says so in Ukrainian when there were no sales', async () => {
    vi.mocked(getSalesByGroup).mockResolvedValue([]);
    renderAs(owner, 'uk');

    expect(await screen.findAllByText('За цей період продажів не було')).not.toHaveLength(0);
  });

  it('keeps the chosen period and grouping and does not reload when the language changes', async () => {
    vi.mocked(getSalesByDay).mockResolvedValue(ownerDays);
    renderAs(owner);
    await screen.findByText('BBW');
    await userEvent.click(screen.getByText('Today'));
    await userEvent.click(screen.getByText('By category'));
    await vi.waitFor(() => expect(getSalesByGroup).toHaveBeenLastCalledWith(expect.any(Object), 'category'));
    await screen.findByText('20/11');
    const summaryCalls = vi.mocked(getSummary).mock.calls.length;
    const dayCalls = vi.mocked(getSalesByDay).mock.calls.length;
    const groupCalls = vi.mocked(getSalesByGroup).mock.calls.length;

    await act(() => i18n.changeLanguage('uk'));

    expect(screen.getByRole('radio', { name: 'Сьогодні' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'За категоріями' })).toBeChecked();
    expect(screen.getByText('20.11')).toBeInTheDocument();
    expect(screen.getByLabelText('Виручка')).toHaveTextContent(/300,00 грн/);
    expect(getSummary).toHaveBeenCalledTimes(summaryCalls);
    expect(getSalesByDay).toHaveBeenCalledTimes(dayCalls);
    expect(getSalesByGroup).toHaveBeenCalledTimes(groupCalls);
  });

  it('shows brand names as stored', async () => {
    vi.mocked(getSalesByGroup).mockResolvedValue([
      {
        group: '{{x}} $t(common.cancel) <b>',
        quantity: 1,
        discount: '0.00',
        revenue: '10.00',
        cost: '5.00',
        profit: '5.00',
      },
    ]);
    renderAs(owner);

    expect(await screen.findByText('{{x}} $t(common.cancel) <b>')).toBeInTheDocument();
  });
});

describe('SalesReport as seller (AC-15)', () => {
  beforeEach(() => {
    vi.mocked(getSalesByDay).mockResolvedValue([
      { day: '2026-11-20', receipts: 1, discount: '5.00', revenue: '100.00' },
      { day: '2026-11-21', receipts: 2, discount: '12.50', revenue: '200.00' },
    ]);
    vi.mocked(getSalesByGroup).mockResolvedValue([{ group: 'BBW', quantity: 3, discount: '0.00', revenue: '300.00' }]);
  });

  it('AC-15: keeps all blocks: summary cards, top products, daily table, group table', async () => {
    renderAs(seller);

    expect(await screen.findByLabelText('Revenue')).toHaveTextContent(/300\.00 UAH/);
    expect(screen.getByLabelText('Returns')).toBeInTheDocument();
    expect(screen.getByLabelText('Receipts')).toBeInTheDocument();
    expect(screen.getByLabelText('Average receipt')).toBeInTheDocument();
    expect(screen.getByText('Мило')).toBeInTheDocument();
    const dayTable = (await screen.findByText('20/11')).closest('table')!;
    expect(within(dayTable).getByRole('row', { name: 'Total' })).toHaveTextContent(/300\.00 UAH/);
    expect(within(dayTable).getByRole('row', { name: 'Total' })).toHaveTextContent(/17\.50 UAH/);
    const groupTable = (await screen.findByText('BBW')).closest('table')!;
    expect(within(groupTable).getByRole('row', { name: 'Total' })).toHaveTextContent(/300\.00 UAH/);
  });

  it('AC-15: has no cost, profit or markup columns, totals or card', async () => {
    renderAs(seller);
    await screen.findByText('BBW');
    await screen.findByText('20/11');

    expect(screen.queryByRole('columnheader', { name: 'Cost' })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Gross profit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Markup' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Average markup')).not.toBeInTheDocument();
    expect(screen.queryByText(/Cost/)).not.toBeInTheDocument();
    expect(screen.queryByText(/profit/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/%/)).not.toBeInTheDocument();
  });

  it('AC-15: owner still sees cost, profit and markup', async () => {
    renderAs(owner);
    await screen.findByText('BBW');

    expect(screen.getAllByRole('columnheader', { name: 'Cost' }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('columnheader', { name: 'Gross profit' }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('columnheader', { name: 'Markup' }).length).toBeGreaterThan(0);
    expect(screen.getByLabelText('Average markup')).toBeInTheDocument();
  });

  it('AC-15: seller sees the seller headings and no cost notes in English', async () => {
    renderAs(seller);
    await screen.findByText('BBW');

    expect(screen.getByRole('heading', { name: 'Revenue by day' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Sales by group' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Revenue and profit by day' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Sales and profit' })).not.toBeInTheDocument();
    expect(screen.queryByText(/purchase price/)).not.toBeInTheDocument();
  });

  it('AC-15: seller has no cost, profit or markup in Ukrainian either', async () => {
    renderAs(seller, 'uk');
    await screen.findByText('BBW');
    await screen.findByText('20.11');

    expect(screen.getByRole('heading', { name: 'Виручка по днях' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Продажі по групах' })).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Собівартість' })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Валовий прибуток' })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Накрутка' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Середня накрутка')).not.toBeInTheDocument();
    expect(screen.queryByText(/Собівартість|собівартість/)).not.toBeInTheDocument();
    expect(screen.queryByText(/прибуток/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/%/)).not.toBeInTheDocument();
  });
});
