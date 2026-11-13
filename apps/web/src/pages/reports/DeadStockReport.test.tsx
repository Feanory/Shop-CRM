import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDeadStock } from '../../api/reports';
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
    expect(screen.getByText('ніколи')).toBeInTheDocument();
    expect(getDeadStock).toHaveBeenCalledWith(60);
  });

  it('changes the number of days', async () => {
    render(<DeadStockReport />);
    await screen.findByText('Into The Night lotion');

    await userEvent.click(screen.getByText('180 днів'));

    await vi.waitFor(() => expect(getDeadStock).toHaveBeenLastCalledWith(180));
  });
});
