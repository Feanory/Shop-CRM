import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CurrentUserProvider } from '../auth/CurrentUserContext';
import { render } from '../test/render';
import { ReportsPage } from './ReportsPage';

// Each tab is tested on its own; here only the switching matters.
vi.mock('./reports/SalesReport', () => ({ SalesReport: () => <div>sales tab</div> }));
vi.mock('./reports/DiscountsReport', () => ({ DiscountsReport: () => <div>discounts tab</div> }));
vi.mock('./reports/StockReport', () => ({ StockReport: () => <div>stock tab</div> }));
vi.mock('./reports/DeadStockReport', () => ({ DeadStockReport: () => <div>dead stock tab</div> }));
vi.mock('./reports/MovementsReport', () => ({ MovementsReport: () => <div>movements tab</div> }));
vi.mock('./reports/QuestionsReport', () => ({ QuestionsReport: () => <div>questions tab</div> }));

const owner = { id: 1, name: 'Owner', login: 'owner', role: 'OWNER' as const };
const seller = { id: 2, name: 'Seller', login: 'seller', role: 'SELLER' as const };

const renderAs = (user: typeof owner | typeof seller) =>
  render(
    <CurrentUserProvider user={user}>
      <ReportsPage />
    </CurrentUserProvider>,
  );

describe('ReportsPage', () => {
  it('opens on sales and renders only the active tab', async () => {
    renderAs(owner);

    expect(screen.getByText('sales tab')).toBeInTheDocument();
    expect(screen.queryByText('stock tab')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Неліквід' }));

    expect(screen.getByText('dead stock tab')).toBeInTheDocument();
    expect(screen.queryByText('sales tab')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Знижки' }));

    expect(screen.getByText('discounts tab')).toBeInTheDocument();
  });

  it('AC-15: owner sees all six tabs', () => {
    renderAs(owner);

    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Продажі',
      'Знижки',
      'Склад',
      'Неліквід',
      'Рух товару',
      'Питання',
    ]);
  });

  it('AC-1: the owner opens the Питання tab and gets its content', async () => {
    renderAs(owner);

    await userEvent.click(screen.getByRole('tab', { name: 'Питання' }));

    expect(screen.getByText('questions tab')).toBeInTheDocument();
    expect(screen.queryByText('sales tab')).not.toBeInTheDocument();
  });

  it('AC-2: the seller has no Питання tab', () => {
    renderAs(seller);

    expect(screen.queryByRole('tab', { name: 'Питання' })).not.toBeInTheDocument();
    expect(screen.queryByText('questions tab')).not.toBeInTheDocument();
  });

  it('AC-15: seller sees only the Sales tab and its report', () => {
    renderAs(seller);

    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(1);
    expect(tabs[0]).toHaveTextContent('Продажі');
    expect(screen.getByText('sales tab')).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Знижки' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Склад' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Неліквід' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Рух товару' })).not.toBeInTheDocument();
  });
});
