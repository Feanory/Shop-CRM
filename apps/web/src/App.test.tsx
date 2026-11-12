import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App';

// Pages are tested on their own; here we only check that tabs switch them.
vi.mock('./pages/PosPage', () => ({ PosPage: () => <p>pos page</p> }));
vi.mock('./pages/ProductsPage', () => ({ ProductsPage: () => <p>products page</p> }));
vi.mock('./pages/ReportsPage', () => ({ ReportsPage: () => <p>reports page</p> }));

describe('App', () => {
  it('opens the checkout first', () => {
    render(<App />);

    expect(screen.getByText('pos page')).toBeInTheDocument();
  });

  it('switches pages with the tabs', async () => {
    render(<App />);

    await userEvent.click(screen.getByRole('button', { name: 'Товари' }));
    expect(screen.getByText('products page')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Звіти' }));
    expect(screen.getByText('reports page')).toBeInTheDocument();
    expect(screen.queryByText('pos page')).not.toBeInTheDocument();
  });
});
