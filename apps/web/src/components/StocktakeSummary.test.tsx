import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makeProduct, makeStocktakeItem } from '../test/fixtures';
import { render } from '../test/render';
import { StocktakeSummary } from './StocktakeSummary';

describe('StocktakeSummary', () => {
  it('shows shortage, surplus and uncounted lines', () => {
    const items = [
      makeStocktakeItem({ productId: 1, counted: 7, expected: 10 }),
      makeStocktakeItem({
        productId: 2,
        counted: 3,
        expected: 1,
        product: makeProduct({ id: 2, purchasePrice: '10.00' }),
      }),
      makeStocktakeItem({ productId: 3, counted: null }),
    ];
    render(<StocktakeSummary items={items} />);

    expect(screen.queryByText(/шт|поз\./)).not.toBeInTheDocument();
    expect(screen.getByText('Shortage (less stock)')).toBeInTheDocument();
    expect(screen.getByText('Surplus (more stock)')).toBeInTheDocument();
    expect(screen.getByText('Not counted')).toBeInTheDocument();
    expect(screen.getByText(/3 pcs · 90\.00 UAH/)).toBeInTheDocument();
    expect(screen.getByText(/2 pcs · 20\.00 UAH/)).toBeInTheDocument();
    expect(screen.getByText('1 item')).toBeInTheDocument();
  });

  it('uses the plural form for the uncounted lines', () => {
    render(
      <StocktakeSummary
        items={[makeStocktakeItem({ productId: 1, counted: null }), makeStocktakeItem({ productId: 2, counted: null })]}
      />,
    );

    expect(screen.getByText('2 items')).toBeInTheDocument();
  });

  it('renders in Ukrainian', () => {
    const items = [
      makeStocktakeItem({ productId: 1, counted: 7, expected: 10 }),
      makeStocktakeItem({ productId: 2, counted: null }),
      makeStocktakeItem({ productId: 3, counted: null }),
    ];
    render(<StocktakeSummary items={items} />, { language: 'uk' });

    expect(screen.getByText('Недостача (товару менше)')).toBeInTheDocument();
    expect(screen.getByText('Надлишок (товару більше)')).toBeInTheDocument();
    expect(screen.getByText('Не пораховано')).toBeInTheDocument();
    expect(screen.getByText(/3 шт · 90,00 грн/)).toBeInTheDocument();
    expect(screen.getByText('2 поз.')).toBeInTheDocument();
  });
});
