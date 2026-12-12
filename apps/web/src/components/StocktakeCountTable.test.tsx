import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeProduct, makeStocktakeItem } from '../test/fixtures';
import { render } from '../test/render';
import { StocktakeCountTable } from './StocktakeCountTable';

const soap = makeStocktakeItem({
  productId: 1,
  counted: 3,
  expected: 9,
  product: makeProduct({ id: 1, name: 'Мило' }),
});
const cream = makeStocktakeItem({ productId: 2, counted: null, product: makeProduct({ id: 2, name: 'Крем' }) });

const renderTable = (items = [soap, cream]) => {
  const onSetCount = vi.fn();
  const onRemoveLine = vi.fn();
  render(<StocktakeCountTable items={items} onSetCount={onSetCount} onRemoveLine={onRemoveLine} emptyText="Пусто" />);
  return { onSetCount, onRemoveLine };
};

describe('StocktakeCountTable', () => {
  it('shows the empty text', () => {
    renderTable([]);

    expect(screen.getByText('Пусто')).toBeInTheDocument();
  });

  it('shows the counted amounts but never the expected stock', () => {
    renderTable();

    expect(screen.getByLabelText('Пораховано: Мило')).toHaveValue('3');
    expect(screen.getByLabelText('Пораховано: Крем')).toHaveValue('');
    expect(screen.queryByText('9')).not.toBeInTheDocument();
  });

  it('saves a typed amount on Enter and an emptied field as not counted', async () => {
    const { onSetCount } = renderTable();

    await userEvent.type(screen.getByLabelText('Пораховано: Крем'), '5{Enter}');
    expect(onSetCount).toHaveBeenCalledWith(2, 5);

    await userEvent.clear(screen.getByLabelText('Пораховано: Мило'));
    await userEvent.tab();
    expect(onSetCount).toHaveBeenCalledWith(1, null);
  });

  it('does not save when nothing changed', async () => {
    const { onSetCount } = renderTable();

    await userEvent.click(screen.getByLabelText('Пораховано: Мило'));
    await userEvent.tab();

    expect(onSetCount).not.toHaveBeenCalled();
  });

  it('removes a line', async () => {
    const { onRemoveLine } = renderTable();

    await userEvent.click(screen.getByRole('button', { name: 'Прибрати: Крем' }));

    expect(onRemoveLine).toHaveBeenCalledWith(2);
  });

  it('shows long lists in parts', async () => {
    const items = Array.from({ length: 120 }, (_, index) =>
      makeStocktakeItem({ productId: index + 1, product: makeProduct({ id: index + 1, name: `Товар ${index + 1}` }) }),
    );
    renderTable(items);

    expect(screen.queryByText('Товар 101')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Показати ще (20)' }));
    expect(screen.getByText('Товар 120')).toBeInTheDocument();
  });
});
