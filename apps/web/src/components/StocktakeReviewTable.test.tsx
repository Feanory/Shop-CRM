import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { makeProduct, makeStocktakeItem } from '../test/fixtures';
import { render } from '../test/render';
import { StocktakeReviewTable } from './StocktakeReviewTable';

const missing = makeStocktakeItem({
  productId: 1,
  counted: 7,
  expected: 10,
  product: makeProduct({ id: 1, name: 'Мило' }),
});
const same = makeStocktakeItem({
  productId: 2,
  counted: 4,
  expected: 4,
  product: makeProduct({ id: 2, name: 'Крем' }),
});
const notCounted = makeStocktakeItem({
  productId: 3,
  counted: null,
  expected: 2,
  product: makeProduct({ id: 3, name: 'Гель' }),
});

describe('StocktakeReviewTable', () => {
  it('shows only lines that need attention', () => {
    render(<StocktakeReviewTable items={[missing, same, notCounted]} />);

    expect(screen.getByText('Мило')).toBeInTheDocument();
    expect(screen.getByText('−3')).toBeInTheDocument();
    expect(screen.getByText(/90,00/)).toBeInTheDocument();
    expect(screen.getByText('не пораховано')).toBeInTheDocument();
    expect(screen.queryByText('Крем')).not.toBeInTheDocument();
  });

  it('shows every line on request', async () => {
    render(<StocktakeReviewTable items={[missing, same]} />);

    await userEvent.click(screen.getByLabelText('Показати всі товари, не лише розбіжності'));

    expect(screen.getByText('Крем')).toBeInTheDocument();
  });

  it('says when everything matches', () => {
    render(<StocktakeReviewTable items={[same]} />);

    expect(screen.getByText('Розбіжностей немає: усе збігається з програмою')).toBeInTheDocument();
  });
});
