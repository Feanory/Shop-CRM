import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { render } from './test/render';

// Pages are tested on their own; here we only check that the menu switches them.
vi.mock('./pages/PosPage', () => ({ PosPage: () => <p>pos page</p> }));
vi.mock('./pages/ProductsPage', () => ({ ProductsPage: () => <p>products page</p> }));
vi.mock('./pages/ReportsPage', () => ({ ReportsPage: () => <p>reports page</p> }));
vi.mock('./pages/SalesPage', () => ({ SalesPage: () => <p>sales page</p> }));
vi.mock('./pages/ReceiptsPage', () => ({ ReceiptsPage: () => <p>receipts page</p> }));
vi.mock('./pages/StocktakesPage', () => ({ StocktakesPage: () => <p>stocktakes page</p> }));
vi.mock('./pages/SuppliersPage', () => ({ SuppliersPage: () => <p>suppliers page</p> }));

describe('App', () => {
  it('shows the store name and opens the checkout first', () => {
    render(<App />);

    expect(screen.getByText('Магазин косметики')).toBeInTheDocument();
    expect(screen.getByText('pos page')).toBeInTheDocument();
  });

  it('AC-1: has a «Продажі» tab between «Каса» and «Товари» that opens the sales page', async () => {
    render(<App />);

    const labels = ['Каса', 'Продажі', 'Товари'].map((label) => screen.getByText(label));
    expect(labels[0].compareDocumentPosition(labels[1]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(labels[1].compareDocumentPosition(labels[2]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await userEvent.click(screen.getByText('Продажі'));
    expect(screen.getByText('sales page')).toBeInTheDocument();
    expect(screen.queryByText('pos page')).not.toBeInTheDocument();
  });

  it('switches pages from the menu', async () => {
    render(<App />);

    await userEvent.click(screen.getByText('Товари'));
    expect(screen.getByText('products page')).toBeInTheDocument();

    await userEvent.click(screen.getByText('Прихід'));
    expect(screen.getByText('receipts page')).toBeInTheDocument();

    await userEvent.click(screen.getByText('Ревізія'));
    expect(screen.getByText('stocktakes page')).toBeInTheDocument();

    await userEvent.click(screen.getByText('Постачальники'));
    expect(screen.getByText('suppliers page')).toBeInTheDocument();

    await userEvent.click(screen.getByText('Звіти'));
    expect(screen.getByText('reports page')).toBeInTheDocument();
    expect(screen.queryByText('pos page')).not.toBeInTheDocument();
  });
});
