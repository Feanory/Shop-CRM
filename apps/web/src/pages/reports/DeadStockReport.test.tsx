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

describe('DeadStockReport', () => {
  it('lists products without sales for 60 days by default', async () => {
    render(<DeadStockReport />);

    expect(await screen.findByText('Into The Night lotion')).toBeInTheDocument();
    expect(screen.getByText('never')).toBeInTheDocument();
    expect(screen.queryByText('ніколи')).not.toBeInTheDocument();
    expect(getDeadStock).toHaveBeenCalledWith(60);
    expect(screen.getByRole('radio', { name: '60 days' })).toBeChecked();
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
});
