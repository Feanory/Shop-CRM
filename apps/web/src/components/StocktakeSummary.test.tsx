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

    expect(screen.getByText(/3 шт · 90,00/)).toBeInTheDocument();
    expect(screen.getByText(/2 шт · 20,00/)).toBeInTheDocument();
    expect(screen.getByText('1 поз.')).toBeInTheDocument();
  });
});
