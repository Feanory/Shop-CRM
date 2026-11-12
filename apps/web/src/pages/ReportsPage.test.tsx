import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getLowStock, getSummary } from '../api/reports';
import { render } from '../test/render';
import { notifyError } from '../utils/notify';
import { ReportsPage } from './ReportsPage';

vi.mock('../api/reports', () => ({ getSummary: vi.fn(), getLowStock: vi.fn() }));
vi.mock('../utils/notify', () => ({ notifyError: vi.fn() }));

beforeEach(() => {
  vi.mocked(getSummary).mockReset().mockResolvedValue({
    from: '',
    to: '',
    revenue: '300.00',
    receipts: 3,
    topProducts: [{ productId: 1, name: 'Мило', quantity: 4 }],
  });
  vi.mocked(getLowStock).mockReset().mockResolvedValue([{ id: 2, name: 'Крем', stock: 0, minStock: 2 }]);
  vi.mocked(notifyError).mockReset();
});

describe('ReportsPage', () => {
  it('shows the summary, top products and low stock', async () => {
    render(<ReportsPage />);

    expect(await screen.findByLabelText('Виручка')).toHaveTextContent(/300,00 грн/);
    expect(screen.getByText('Мило')).toBeInTheDocument();
    expect(await screen.findByText('Крем')).toBeInTheDocument();
    expect(screen.getByText('0 (мін. 2)')).toBeInTheDocument();
  });

  it('shows an error when loading fails', async () => {
    const error = new Error('HTTP 500');
    vi.mocked(getSummary).mockRejectedValue(error);
    render(<ReportsPage />);

    await vi.waitFor(() => expect(notifyError).toHaveBeenCalledWith(error));
  });
});
