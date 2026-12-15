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
    expect(rows[0]).toHaveTextContent('1.Крем5 pcs');
    expect(rows[1]).toHaveTextContent('2.Мило2 pcs');
  });

  it('says so when there were no sales', () => {
    render(<TopProductsList products={[]} />);

    expect(screen.getByText('No sales in this period')).toBeInTheDocument();
  });

  it('renders in Ukrainian', () => {
    const { unmount } = render(<TopProductsList products={[{ productId: 2, name: 'Крем', quantity: 5 }]} />, {
      language: 'uk',
    });
    expect(screen.getAllByRole('row')[0]).toHaveTextContent('1.Крем5 шт.');
    unmount();

    render(<TopProductsList products={[]} />, { language: 'uk' });
    expect(screen.getByText('За цей період продажів не було')).toBeInTheDocument();
  });

  it('shows a product name as stored', () => {
    render(<TopProductsList products={[{ productId: 3, name: '{{x}} $t(common.cancel) <b>Gel</b>', quantity: 1 }]} />);

    expect(screen.getByText('{{x}} $t(common.cancel) <b>Gel</b>')).toBeInTheDocument();
  });
});
