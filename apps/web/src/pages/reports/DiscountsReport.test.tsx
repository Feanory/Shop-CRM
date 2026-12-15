import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDiscountedLines } from '../../api/reports';
import { i18n } from '../../i18n';
import { render } from '../../test/render';
import type { DiscountedLine } from '../../types/reports';
import { notifyError } from '../../utils/notify';
import { DiscountsReport } from './DiscountsReport';

vi.mock('../../api/reports', () => ({ getDiscountedLines: vi.fn() }));
vi.mock('../../utils/notify', () => ({ notifyError: vi.fn() }));

const line = (overrides: Partial<DiscountedLine>): DiscountedLine => ({
  id: 1,
  quantity: 2,
  price: '450.00',
  discount: '90.00',
  sale: { id: 412, createdAt: '2026-11-27T10:00:00.000Z' },
  product: { id: 1, sku: '07599', name: 'Крем BBW', brand: 'BBW' },
  ...overrides,
});

beforeEach(() => {
  vi.mocked(getDiscountedLines)
    .mockReset()
    .mockResolvedValue([
      line({}),
      line({
        id: 2,
        quantity: 1,
        price: '120.00',
        discount: '20.00',
        sale: { id: 415, createdAt: '2026-11-27T12:00:00.000Z' },
        product: { id: 2, sku: '09032', name: 'Мило лаванда', brand: null },
      }),
    ]);
  vi.mocked(notifyError).mockReset();
});

const NOTE_EN = "The line discount is the product's own discount plus its share of the receipt discount.";
const NOTE_UK = 'Знижка рядка — власна знижка на товар разом із його часткою знижки на чек.';

describe('DiscountsReport', () => {
  it('lists discounted lines with the discount share and what was paid', async () => {
    render(<DiscountsReport />);

    const row = (await screen.findByText('Крем BBW')).closest('tr')!;
    expect(within(row).getByRole('cell', { name: '#412' })).toBeInTheDocument();
    expect(row).not.toHaveTextContent('№');
    expect(row).toHaveTextContent('07599');
    expect(row).toHaveTextContent('−90.00 UAH (10.0%)');
    expect(row).toHaveTextContent('810.00 UAH');
    expect(row).toHaveTextContent('450.00 UAH');
    expect(row).toHaveTextContent(/27\/11\/2026/);
    expect(getDiscountedLines).toHaveBeenCalledWith(expect.objectContaining({ from: expect.any(String) }));
  });

  it('has the columns and the note in English', async () => {
    render(<DiscountsReport />);
    await screen.findByText('Крем BBW');

    for (const label of ['Date', 'Receipt', 'Product', 'Qty', 'Price', 'Discount', 'Paid']) {
      expect(screen.getByRole('columnheader', { name: label })).toBeInTheDocument();
    }
    expect(screen.getByText(NOTE_EN)).toBeInTheDocument();
    expect(screen.queryByText(NOTE_UK)).not.toBeInTheDocument();
    expect(screen.queryByText(/Показано останні/)).not.toBeInTheDocument();
  });

  it('sums quantity, discount and paid amount', async () => {
    render(<DiscountsReport />);
    await screen.findByText('Крем BBW');

    const totals = screen.getByRole('row', { name: 'Total' });
    expect(within(totals).getByText('3')).toBeInTheDocument();
    expect(within(totals).getByRole('cell', { name: 'Total' })).toBeInTheDocument();
    // 110 off 1020 before discounts
    expect(totals).toHaveTextContent('−110.00 UAH (10.8%)');
    expect(totals).toHaveTextContent('910.00 UAH');
  });

  it('shows a hint when there were no discounts', async () => {
    vi.mocked(getDiscountedLines).mockResolvedValue([]);
    render(<DiscountsReport />);

    expect(await screen.findByText('No discounts in this period')).toBeInTheDocument();
    expect(screen.queryByText('За цей період знижок не було')).not.toBeInTheDocument();
  });

  it('warns that only the last 500 lines are shown', async () => {
    vi.mocked(getDiscountedLines).mockResolvedValue(Array.from({ length: 500 }, (_, index) => line({ id: index + 1 })));
    render(<DiscountsReport />);

    expect(await screen.findByText('Showing the last 500 lines. Narrow the period.')).toBeInTheDocument();
  });

  it('reloads for another period', async () => {
    render(<DiscountsReport />);
    await screen.findByText('Крем BBW');

    await userEvent.click(screen.getByText('Today'));

    await vi.waitFor(() => expect(getDiscountedLines).toHaveBeenCalledTimes(2));
  });

  it('renders in Ukrainian with Ukrainian money, shares and dates', async () => {
    render(<DiscountsReport />, { language: 'uk' });

    const row = (await screen.findByText('Крем BBW')).closest('tr')!;
    expect(within(row).getByRole('cell', { name: '№412' })).toBeInTheDocument();
    expect(row).toHaveTextContent(/−90,00 грн \(10,0 %\)/);
    expect(row).toHaveTextContent(/810,00 грн/);
    expect(row).toHaveTextContent(/27\.11\.26/);
    for (const label of ['Дата', 'Чек', 'Товар', 'К-сть', 'Ціна', 'Знижка', 'Сплачено']) {
      expect(screen.getByRole('columnheader', { name: label })).toBeInTheDocument();
    }
    const totals = screen.getByRole('row', { name: 'Разом' });
    expect(totals).toHaveTextContent(/−110,00 грн \(10,8 %\)/);
    expect(screen.getByText(NOTE_UK)).toBeInTheDocument();
  });

  it('says there were no discounts and warns about the limit in Ukrainian', async () => {
    vi.mocked(getDiscountedLines).mockResolvedValue([]);
    const { unmount } = render(<DiscountsReport />, { language: 'uk' });
    expect(await screen.findByText('За цей період знижок не було')).toBeInTheDocument();
    unmount();

    vi.mocked(getDiscountedLines).mockResolvedValue(Array.from({ length: 500 }, (_, index) => line({ id: index + 1 })));
    render(<DiscountsReport />, { language: 'uk' });
    expect(await screen.findByText('Показано останні 500 рядків. Звузьте період.')).toBeInTheDocument();
  });

  it('keeps the chosen period and does not reload when the language changes', async () => {
    render(<DiscountsReport />);
    await screen.findByText('Крем BBW');
    await userEvent.click(screen.getByText('Today'));
    await vi.waitFor(() => expect(getDiscountedLines).toHaveBeenCalledTimes(2));
    await screen.findByText('Крем BBW');
    const calls = vi.mocked(getDiscountedLines).mock.calls.length;

    await act(() => i18n.changeLanguage('uk'));

    expect(screen.getByRole('radio', { name: 'Сьогодні' })).toBeChecked();
    expect(screen.getByText('Крем BBW').closest('tr')).toHaveTextContent(/−90,00 грн \(10,0 %\)/);
    expect(getDiscountedLines).toHaveBeenCalledTimes(calls);
  });

  it('shows product names as stored', async () => {
    vi.mocked(getDiscountedLines).mockResolvedValue([
      line({ product: { id: 9, sku: 'A&B', name: '{{x}} $t(common.cancel) <b>', brand: null } }),
    ]);
    render(<DiscountsReport />);

    expect(await screen.findByText('{{x}} $t(common.cancel) <b>')).toBeInTheDocument();
  });
});
