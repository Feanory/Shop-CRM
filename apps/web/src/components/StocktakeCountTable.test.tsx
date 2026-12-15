import { act, screen } from '@testing-library/react';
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

const renderTable = (items = [soap, cream], language: 'en' | 'uk' = 'en') => {
  const onSetCount = vi.fn();
  const onRemoveLine = vi.fn();
  render(
    <StocktakeCountTable items={items} onSetCount={onSetCount} onRemoveLine={onRemoveLine} emptyText="Nothing here" />,
    {
      language,
    },
  );
  return { onSetCount, onRemoveLine };
};

describe('StocktakeCountTable', () => {
  it('shows the empty text', () => {
    renderTable([]);

    expect(screen.getByText('Nothing here')).toBeInTheDocument();
  });

  it('shows the counted amounts but never the expected stock', () => {
    renderTable();

    expect(screen.getByRole('columnheader', { name: 'Product' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Counted, pcs' })).toBeInTheDocument();
    expect(screen.getByLabelText('Counted: Мило')).toHaveValue('3');
    expect(screen.getByLabelText('Counted: Крем')).toHaveValue('');
    expect(screen.queryByText('9')).not.toBeInTheDocument();
  });

  it('saves a typed amount on Enter and an emptied field as not counted', async () => {
    const { onSetCount } = renderTable();

    await userEvent.type(screen.getByLabelText('Counted: Крем'), '5{Enter}');
    expect(onSetCount).toHaveBeenCalledWith(2, 5);

    await userEvent.clear(screen.getByLabelText('Counted: Мило'));
    await userEvent.tab();
    expect(onSetCount).toHaveBeenCalledWith(1, null);
  });

  it('does not save when nothing changed', async () => {
    const { onSetCount } = renderTable();

    await userEvent.click(screen.getByLabelText('Counted: Мило'));
    await userEvent.tab();

    expect(onSetCount).not.toHaveBeenCalled();
  });

  it('removes a line', async () => {
    const { onRemoveLine } = renderTable();

    await userEvent.click(screen.getByRole('button', { name: 'Remove: Крем' }));

    expect(onRemoveLine).toHaveBeenCalledWith(2);
  });

  it('shows long lists in parts', async () => {
    const items = Array.from({ length: 120 }, (_, index) =>
      makeStocktakeItem({ productId: index + 1, product: makeProduct({ id: index + 1, name: `Товар ${index + 1}` }) }),
    );
    renderTable(items);

    expect(screen.queryByText('Товар 101')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Show more (20)' }));
    expect(screen.getByText('Товар 120')).toBeInTheDocument();
  });

  it('renders in Ukrainian', () => {
    renderTable([soap, cream], 'uk');

    expect(screen.getByRole('columnheader', { name: 'Товар' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Пораховано, шт' })).toBeInTheDocument();
    expect(screen.getByLabelText('Пораховано: Мило')).toHaveValue('3');
    expect(screen.getByRole('button', { name: 'Прибрати: Крем' })).toBeInTheDocument();
  });

  it('renders the show more button in Ukrainian', () => {
    const items = Array.from({ length: 120 }, (_, index) =>
      makeStocktakeItem({ productId: index + 1, product: makeProduct({ id: index + 1, name: `Товар ${index + 1}` }) }),
    );
    renderTable(items, 'uk');

    expect(screen.getByRole('button', { name: 'Показати ще (20)' })).toBeInTheDocument();
  });

  it('keeps a typed, not yet saved count when the language changes', async () => {
    const { onSetCount } = renderTable();
    await userEvent.type(screen.getByLabelText('Counted: Крем'), '5');

    const { i18n } = await import('../i18n');
    await act(() => i18n.changeLanguage('uk'));

    expect(screen.getByLabelText('Пораховано: Крем')).toHaveValue('5');
    expect(screen.queryByLabelText('Counted: Крем')).not.toBeInTheDocument();
    expect(onSetCount).not.toHaveBeenCalled();
  });
});
