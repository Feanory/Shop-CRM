import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getLowStock, getSummary } from '../api/reports';
import { ReportsPage } from './ReportsPage';

vi.mock('../api/reports', () => ({ getSummary: vi.fn(), getLowStock: vi.fn() }));

beforeEach(() => {
  vi.mocked(getSummary).mockReset().mockResolvedValue({
    from: '',
    to: '',
    revenue: '300.00',
    receipts: 3,
    topProducts: [{ productId: 1, name: 'Мило', quantity: 4 }],
  });
  vi.mocked(getLowStock).mockReset().mockResolvedValue([{ id: 2, name: 'Крем', stock: 0, minStock: 2 }]);
});

describe('ReportsPage', () => {
  it('shows the summary, top products and low stock', async () => {
    render(<ReportsPage />);

    expect(await screen.findByText(/Виручка/)).toHaveTextContent(/300,00\s₴/);
    expect(screen.getByText('Мило — 4 шт.')).toBeInTheDocument();
    expect(await screen.findByText('Крем: 0 (мін. 2)')).toBeInTheDocument();
  });

  it('shows an error when loading fails', async () => {
    vi.mocked(getSummary).mockRejectedValue(new Error('HTTP 500'));
    render(<ReportsPage />);

    expect(await screen.findByText('HTTP 500')).toBeInTheDocument();
  });
});
