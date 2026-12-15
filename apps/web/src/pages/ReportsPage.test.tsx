import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CurrentUserProvider } from '../auth/CurrentUserContext';
import { i18n } from '../i18n';
import { render } from '../test/render';
import { ReportsPage } from './ReportsPage';

// Each tab is tested on its own; here only the switching matters.
const mounts = vi.hoisted(() => ({ sales: 0, dead: 0 }));

vi.mock('./reports/SalesReport', async () => {
  const { useEffect } = await import('react');
  return {
    SalesReport: () => {
      useEffect(() => {
        mounts.sales += 1;
      }, []);
      return <div>sales tab</div>;
    },
  };
});
vi.mock('./reports/DiscountsReport', () => ({ DiscountsReport: () => <div>discounts tab</div> }));
vi.mock('./reports/StockReport', () => ({ StockReport: () => <div>stock tab</div> }));
vi.mock('./reports/DeadStockReport', async () => {
  const { useEffect } = await import('react');
  return {
    DeadStockReport: () => {
      useEffect(() => {
        mounts.dead += 1;
      }, []);
      return <div>dead stock tab</div>;
    },
  };
});
vi.mock('./reports/MovementsReport', () => ({ MovementsReport: () => <div>movements tab</div> }));
vi.mock('./reports/QuestionsReport', () => ({ QuestionsReport: () => <div>questions tab</div> }));

const owner = { id: 1, name: 'Owner', login: 'owner', role: 'OWNER' as const };
const seller = { id: 2, name: 'Seller', login: 'seller', role: 'SELLER' as const };

const renderAs = (user: typeof owner | typeof seller, language: 'en' | 'uk' = 'en') =>
  render(
    <CurrentUserProvider user={user}>
      <ReportsPage />
    </CurrentUserProvider>,
    { language },
  );

describe('ReportsPage', () => {
  it('opens on sales and renders only the active tab', async () => {
    renderAs(owner);

    expect(screen.getByText('sales tab')).toBeInTheDocument();
    expect(screen.queryByText('stock tab')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Dead stock' }));

    expect(screen.getByText('dead stock tab')).toBeInTheDocument();
    expect(screen.queryByText('sales tab')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Discounts' }));

    expect(screen.getByText('discounts tab')).toBeInTheDocument();
  });

  it('AC-15: owner sees all six tabs', () => {
    renderAs(owner);

    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Sales',
      'Discounts',
      'Stock',
      'Dead stock',
      'Stock movements',
      'Questions',
    ]);
  });

  it('AC-1: the owner opens the Questions tab and gets its content', async () => {
    renderAs(owner);

    await userEvent.click(screen.getByRole('tab', { name: 'Questions' }));

    expect(screen.getByText('questions tab')).toBeInTheDocument();
    expect(screen.queryByText('sales tab')).not.toBeInTheDocument();
  });

  it('AC-2: the seller has no Questions tab', () => {
    renderAs(seller);

    expect(screen.queryByRole('tab', { name: 'Questions' })).not.toBeInTheDocument();
    expect(screen.queryByText('questions tab')).not.toBeInTheDocument();
  });

  it('AC-15: seller sees only the Sales tab and its report', () => {
    renderAs(seller);

    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(1);
    expect(tabs[0]).toHaveTextContent('Sales');
    expect(screen.getByText('sales tab')).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Discounts' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Stock' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Dead stock' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Stock movements' })).not.toBeInTheDocument();
  });

  it('shows the page title in English', () => {
    renderAs(owner);

    expect(screen.getByRole('heading', { name: 'Reports' })).toBeInTheDocument();
  });

  it('renders the title and the six tabs in Ukrainian', async () => {
    renderAs(owner, 'uk');

    expect(screen.getByRole('heading', { name: 'Звіти' })).toBeInTheDocument();
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Продажі',
      'Знижки',
      'Склад',
      'Неліквід',
      'Рух товару',
      'Питання',
    ]);
    await userEvent.click(screen.getByRole('tab', { name: 'Питання' }));
    expect(screen.getByText('questions tab')).toBeInTheDocument();
  });

  it('renders the seller tab in Ukrainian', () => {
    renderAs(seller, 'uk');

    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(1);
    expect(tabs[0]).toHaveTextContent('Продажі');
    expect(screen.queryByRole('tab', { name: 'Питання' })).not.toBeInTheDocument();
  });

  it('keeps the chosen tab, without remounting it, when the language changes', async () => {
    renderAs(owner);
    await userEvent.click(screen.getByRole('tab', { name: 'Dead stock' }));
    const deadMounts = mounts.dead;

    await act(() => i18n.changeLanguage('uk'));

    expect(screen.getByRole('tab', { name: 'Неліквід' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('dead stock tab')).toBeInTheDocument();
    expect(screen.queryByText('sales tab')).not.toBeInTheDocument();
    expect(mounts.dead).toBe(deadMounts);
  });
});
