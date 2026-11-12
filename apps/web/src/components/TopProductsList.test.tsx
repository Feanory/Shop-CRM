import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { render } from '../test/render';
import { TopProductsList } from './TopProductsList';

describe('TopProductsList', () => {
  it('shows products in the given order with quantities', () => {
    render(
      <TopProductsList
        products={[
          { productId: 2, name: 'Крем', quantity: 5 },
          { productId: 1, name: 'Мило', quantity: 2 },
        ]}
      />,
    );

    const rows = screen.getAllByRole('row');
    expect(rows[0]).toHaveTextContent('1.Крем5 шт.');
    expect(rows[1]).toHaveTextContent('2.Мило2 шт.');
  });

  it('says so when there were no sales', () => {
    render(<TopProductsList products={[]} />);

    expect(screen.getByText(/ще не було продажів/)).toBeInTheDocument();
  });
});
