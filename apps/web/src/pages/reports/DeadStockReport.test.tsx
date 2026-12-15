import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDeadStock } from '../../api/reports';
import { i18n } from '../../i18n';
import { render } from '../../test/render';
import { DeadStockReport } from './DeadStockReport';

vi.mock('../../api/reports', () => ({ getDeadStock: vi.fn() }));
vi.mock('../../utils/notify', () => ({ notifyError: vi.fn() }));

beforeEach(() => {
  vi.mocked(getDeadStock)
    .mockReset()
    .mockResolvedValue([
      {
        id: 1,
        sku: '07062',
        name: 'Into The Night lotion',
        brand: 'BBW',
        category: 'lotion',
        stock: 13,
        costValue: '3430.96',
        lastSaleAt: null,
      },
    ]);
});

const HINT_EN =
  'Products in stock that were not sold in the chosen period. Candidates for a promotion or a return to the supplier.';

describe('DeadStockReport', () => {
  it('lists products without sales for 60 days by default', async () => {
    render(<DeadStockReport />);

    expect(await screen.findByText('Into The Night lotion')).toBeInTheDocument();
    expect(screen.getByText('never')).toBeInTheDocument();
    expect(screen.queryByText('ніколи')).not.toBeInTheDocument();
    expect(getDeadStock).toHaveBeenCalledWith(60);
    expect(screen.getByRole('radio', { name: '60 days' })).toBeChecked();
  });

  it('has the heading, the options, the hint and the columns in English', async () => {
    render(<DeadStockReport />);
    await screen.findByText('Into The Night lotion');

    expect(screen.getByRole('heading', { name: 'No sales for' })).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'No sales for' })).toBeInTheDocument();
    for (const label of ['30 days', '60 days', '90 days', '180 days']) {
      expect(screen.getByRole('radio', { name: label })).toBeInTheDocument();
    }
    expect(screen.getByText(HINT_EN)).toBeInTheDocument();
    for (const label of ['SKU', 'Name', 'Brand', 'Stock', 'Frozen', 'Last sale']) {
      expect(screen.getByRole('columnheader', { name: label })).toBeInTheDocument();
    }
    expect(screen.getByRole('row', { name: 'Total' })).toHaveTextContent('3,430.96 UAH');
    expect(screen.queryByText('30 днів')).not.toBeInTheDocument();
  });

  it('shows the date of the last sale in the English format', async () => {
    vi.mocked(getDeadStock).mockResolvedValue([
      {
        id: 2,
        sku: '1',
        name: 'Soap',
        brand: 'BBW',
        category: 'soap',
        stock: 1,
        costValue: '10.00',
        lastSaleAt: '2026-11-27T10:00:00.000Z',
      },
    ]);
    render(<DeadStockReport />);

    const row = (await screen.findByText('Soap')).closest('tr')!;
    expect(row).toHaveTextContent(/27\/11\/2026/);
    expect(screen.queryByText('never')).not.toBeInTheDocument();
  });

  it('says everything sells when there is no dead stock', async () => {
    vi.mocked(getDeadStock).mockResolvedValue([]);
    render(<DeadStockReport />);

    expect(await screen.findByText('Everything sells: no dead stock')).toBeInTheDocument();
    expect(screen.queryByText('Усе продається — неліквіду немає')).not.toBeInTheDocument();
  });

  it('changes the number of days', async () => {
    render(<DeadStockReport />);
    await screen.findByText('Into The Night lotion');

    await userEvent.click(screen.getByText('180 days'));

    await vi.waitFor(() => expect(getDeadStock).toHaveBeenLastCalledWith(180));
  });

  it('renders in Ukrainian with Ukrainian money and dates', async () => {
    vi.mocked(getDeadStock).mockResolvedValue([
      {
        id: 2,
        sku: '1',
        name: 'Мило',
        brand: 'BBW',
        category: 'soap',
        stock: 1,
        costValue: '1234.50',
        lastSaleAt: '2026-11-27T10:00:00.000Z',
      },
    ]);
    render(<DeadStockReport />, { language: 'uk' });

    const row = (await screen.findByText('Мило')).closest('tr')!;
    expect(row).toHaveTextContent(/1\s234,50 грн/);
    expect(row).toHaveTextContent(/27\.11\.26/);
    expect(screen.getByRole('heading', { name: 'Без продажів за' })).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Без продажів за' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '30 днів' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '180 днів' })).toBeInTheDocument();
    expect(
      screen.getByText(
        'Товари на складі, які не продавались за обраний період. Кандидати на акцію або повернення постачальнику.',
      ),
    ).toBeInTheDocument();
    for (const label of ['Артикул', 'Назва', 'Бренд', 'Залишок', 'Заморожено', 'Останній продаж']) {
      expect(screen.getByRole('columnheader', { name: label })).toBeInTheDocument();
    }
    expect(screen.getByRole('row', { name: 'Разом' })).toBeInTheDocument();
  });

  it('says "ніколи" and the empty text in Ukrainian', async () => {
    render(<DeadStockReport />, { language: 'uk' });
    expect(await screen.findByText('ніколи')).toBeInTheDocument();

    vi.mocked(getDeadStock).mockResolvedValue([]);
    await userEvent.click(screen.getByText('90 днів'));

    expect(await screen.findByText('Усе продається — неліквіду немає')).toBeInTheDocument();
  });

  it('keeps the chosen days and does not reload when the language changes', async () => {
    render(<DeadStockReport />);
    await screen.findByText('Into The Night lotion');
    await userEvent.click(screen.getByText('180 days'));
    await vi.waitFor(() => expect(getDeadStock).toHaveBeenLastCalledWith(180));
    await screen.findByText('Into The Night lotion');
    const calls = vi.mocked(getDeadStock).mock.calls.length;

    await act(() => i18n.changeLanguage('uk'));

    expect(screen.getByRole('radio', { name: '180 днів' })).toBeChecked();
    expect(screen.getByText('ніколи')).toBeInTheDocument();
    expect(getDeadStock).toHaveBeenCalledTimes(calls);
  });

  it('shows names as stored', async () => {
    vi.mocked(getDeadStock).mockResolvedValue([
      {
        id: 3,
        sku: '1',
        name: '{{x}} $t(common.cancel) <b>',
        brand: 'A & B',
        category: 'x',
        stock: 1,
        costValue: '1.00',
        lastSaleAt: null,
      },
    ]);
    render(<DeadStockReport />);

    expect(await screen.findByText('{{x}} $t(common.cancel) <b>')).toBeInTheDocument();
    expect(screen.getByText('A & B')).toBeInTheDocument();
  });
});
