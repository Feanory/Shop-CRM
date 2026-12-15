import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getMovementsJournal } from '../../api/reports';
import { render } from '../../test/render';
import { MovementsReport } from './MovementsReport';

vi.mock('../../api/reports', () => ({ getMovementsJournal: vi.fn() }));
vi.mock('../../utils/notify', () => ({ notifyError: vi.fn() }));

beforeEach(() => {
  vi.mocked(getMovementsJournal)
    .mockReset()
    .mockResolvedValue([
      {
        id: 1,
        productId: 1,
        type: 'WRITE_OFF',
        quantity: -1,
        unitCost: '30.00',
        note: 'розбитий флакон',
        saleId: null,
        createdAt: '2026-11-13T10:00:00.000Z',
        product: { id: 1, sku: '07207', name: 'A Thousand Wishes lotion', brand: 'BBW' },
      },
    ]);
});

describe('MovementsReport', () => {
  it('shows the journal with products for the last 30 days', async () => {
    render(<MovementsReport />);

    expect(await screen.findByText('розбитий флакон')).toBeInTheDocument();
    expect(screen.getByText('07207')).toBeInTheDocument();
    expect(getMovementsJournal).toHaveBeenCalledWith(expect.objectContaining({ from: expect.any(String) }), null);
  });

  it('filters by operation type', async () => {
    render(<MovementsReport />);
    await screen.findByText('розбитий флакон');

    await userEvent.click(screen.getByRole('combobox', { name: 'Operation type' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Write-off' }));

    await vi.waitFor(() => expect(getMovementsJournal).toHaveBeenLastCalledWith(expect.any(Object), 'WRITE_OFF'));
  });

  it('shows the placeholder and the translated system note in English', async () => {
    vi.mocked(getMovementsJournal).mockResolvedValue([
      {
        id: 2,
        productId: 1,
        type: 'WRITE_OFF',
        quantity: -1,
        unitCost: '30.00',
        note: 'Тестер',
        saleId: null,
        createdAt: '2026-11-13T10:00:00.000Z',
        product: { id: 1, sku: '07207', name: 'A Thousand Wishes lotion', brand: 'BBW' },
      },
    ]);
    render(<MovementsReport />);

    expect(await screen.findByText('Tester')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('All operations')).toBeInTheDocument();
  });

  it('shows the Ukrainian filter texts and type labels', async () => {
    render(<MovementsReport />, { language: 'uk' });
    await screen.findByText('розбитий флакон');

    expect(screen.getByPlaceholderText('Усі операції')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('combobox', { name: 'Тип операції' }));
    expect(await screen.findByRole('option', { name: 'Списання' })).toBeInTheDocument();
  });

  it('shows the limit hint at 500 operations in English and Ukrainian', async () => {
    const many = Array.from({ length: 500 }, (_, index) => ({
      id: index + 1,
      productId: 1,
      type: 'SALE' as const,
      quantity: -1,
      unitCost: '30.00',
      note: null,
      saleId: index + 1,
      createdAt: '2026-11-13T10:00:00.000Z',
      product: { id: 1, sku: '07207', name: 'A Thousand Wishes lotion', brand: 'BBW' },
    }));
    vi.mocked(getMovementsJournal).mockResolvedValue(many);
    const { unmount } = render(<MovementsReport />);

    expect(
      await screen.findByText('Showing the last 500 operations. Narrow the period or choose a type.'),
    ).toBeInTheDocument();
    unmount();

    render(<MovementsReport />, { language: 'uk' });
    expect(
      await screen.findByText('Показано останні 500 операцій. Звузьте період або оберіть тип.'),
    ).toBeInTheDocument();
  });
});
