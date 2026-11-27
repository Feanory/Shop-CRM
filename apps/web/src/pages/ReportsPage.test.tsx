import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { ReportsPage } from './ReportsPage';

// Each tab is tested on its own; here only the switching matters.
vi.mock('./reports/SalesReport', () => ({ SalesReport: () => <div>sales tab</div> }));
vi.mock('./reports/DiscountsReport', () => ({ DiscountsReport: () => <div>discounts tab</div> }));
vi.mock('./reports/StockReport', () => ({ StockReport: () => <div>stock tab</div> }));
vi.mock('./reports/DeadStockReport', () => ({ DeadStockReport: () => <div>dead stock tab</div> }));
vi.mock('./reports/MovementsReport', () => ({ MovementsReport: () => <div>movements tab</div> }));

describe('ReportsPage', () => {
  it('opens on sales and renders only the active tab', async () => {
    render(<ReportsPage />);

    expect(screen.getByText('sales tab')).toBeInTheDocument();
    expect(screen.queryByText('stock tab')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Неліквід' }));

    expect(screen.getByText('dead stock tab')).toBeInTheDocument();
    expect(screen.queryByText('sales tab')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Знижки' }));

    expect(screen.getByText('discounts tab')).toBeInTheDocument();
  });
});
