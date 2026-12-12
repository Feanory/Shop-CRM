import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Product } from '@crm/shared';
import { makeProduct } from '../test/fixtures';
import { render } from '../test/render';
import { ProductsTable, type ProductSort } from './ProductsTable';

const byName: ProductSort = { field: 'name', order: 'asc' };

describe('ProductsTable', () => {
  it('shows product rows', () => {
    render(<ProductsTable products={[makeProduct()]} sort={byName} onSortChange={vi.fn()} onOpen={vi.fn()} />);

    expect(screen.getByText('Мило лавандове')).toBeInTheDocument();
    expect(screen.getByText('SKU-1')).toBeInTheDocument();
    expect(screen.getByText(/50,00 грн/)).toBeInTheDocument();
  });

  it('shows a placeholder when the list is empty', () => {
    render(<ProductsTable products={[]} sort={byName} onSortChange={vi.fn()} onOpen={vi.fn()} />);

    expect(screen.getByText('Товарів не знайдено')).toBeInTheDocument();
  });

  it('marks the sorted column', () => {
    render(<ProductsTable products={[makeProduct()]} sort={byName} onSortChange={vi.fn()} onOpen={vi.fn()} />);

    expect(screen.getByRole('columnheader', { name: /Назва/ })).toHaveAttribute('aria-sort', 'ascending');
    expect(screen.getByRole('columnheader', { name: /Ціна/ })).toHaveAttribute('aria-sort', 'none');
  });

  it('sorts by a new column ascending, then flips the active one', async () => {
    const onSortChange = vi.fn();
    render(<ProductsTable products={[makeProduct()]} sort={byName} onSortChange={onSortChange} onOpen={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: /Залишок/ }));
    await userEvent.click(screen.getByRole('button', { name: /Назва/ }));

    expect(onSortChange).toHaveBeenNthCalledWith(1, { field: 'stock', order: 'asc' });
    expect(onSortChange).toHaveBeenNthCalledWith(2, { field: 'name', order: 'desc' });
  });

  it('opens a product on row click', async () => {
    const onOpen = vi.fn();
    const product = makeProduct();
    render(<ProductsTable products={[product]} sort={byName} onSortChange={vi.fn()} onOpen={onOpen} />);

    await userEvent.click(screen.getByText('Мило лавандове'));

    expect(onOpen).toHaveBeenCalledWith(product);
  });

  it('AC-11: shows the purchase price column and sort by default', async () => {
    const onSortChange = vi.fn();
    render(<ProductsTable products={[makeProduct()]} sort={byName} onSortChange={onSortChange} onOpen={vi.fn()} />);

    expect(screen.getByRole('columnheader', { name: /Закупівля/ })).toBeInTheDocument();
    expect(screen.getByText(/30,00 грн/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Закупівля/ }));
    expect(onSortChange).toHaveBeenCalledWith({ field: 'purchasePrice', order: 'asc' });
  });

  it('AC-11: showCost={false} hides the purchase price column, value and sort', () => {
    const { purchasePrice: _hidden, ...withoutCost } = makeProduct();
    render(
      <ProductsTable
        products={[withoutCost as Product]}
        sort={byName}
        onSortChange={vi.fn()}
        onOpen={vi.fn()}
        showCost={false}
      />,
    );

    expect(screen.queryByRole('columnheader', { name: /Закупівля/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Закупівля/ })).not.toBeInTheDocument();
    expect(screen.getAllByRole('columnheader')).toHaveLength(6);
    expect(screen.getByRole('columnheader', { name: /Ціна/ })).toBeInTheDocument();
    expect(screen.getByText(/50,00 грн/)).toBeInTheDocument();
    expect(screen.queryByText(/NaN|undefined/)).not.toBeInTheDocument();
  });

  it('AC-11: showCost={false} hides the purchase price even if the data carries it', () => {
    render(
      <ProductsTable
        products={[makeProduct()]}
        sort={byName}
        onSortChange={vi.fn()}
        onOpen={vi.fn()}
        showCost={false}
      />,
    );

    expect(screen.queryByText(/30,00 грн/)).not.toBeInTheDocument();
  });
});
