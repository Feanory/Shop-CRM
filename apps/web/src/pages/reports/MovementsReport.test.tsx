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
        note: 'Брак',
        saleId: null,
        createdAt: '2026-11-13T10:00:00.000Z',
        product: { id: 1, sku: '07207', name: 'A Thousand Wishes lotion', brand: 'BBW' },
      },
    ]);
});

describe('MovementsReport', () => {
  it('shows the journal with products for the last 30 days', async () => {
    render(<MovementsReport />);

    expect(await screen.findByText('Брак')).toBeInTheDocument();
    expect(screen.getByText('07207')).toBeInTheDocument();
    expect(getMovementsJournal).toHaveBeenCalledWith(expect.objectContaining({ from: expect.any(String) }), null);
  });

  it('filters by operation type', async () => {
    render(<MovementsReport />);
    await screen.findByText('Брак');

    await userEvent.click(screen.getByRole('combobox', { name: 'Тип операції' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Списання' }));

    await vi.waitFor(() => expect(getMovementsJournal).toHaveBeenLastCalledWith(expect.any(Object), 'WRITE_OFF'));
  });
});
