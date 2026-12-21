import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Product } from '@crm/shared';
import { makeProduct } from '../test/fixtures';
import { render } from '../test/render';
import { mockSmallScreen } from '../test/smallScreen';
import { ProductsTable, type ProductSort } from './ProductsTable';

const byName: ProductSort = { field: 'name', order: 'asc' };

describe('ProductsTable on a small screen', () => {
  it('opens a product, and changes the sort field and direction', async () => {
    mockSmallScreen();
    const onSortChange = vi.fn();
    const onOpen = vi.fn();
    const product = makeProduct();
    render(<ProductsTable products={[product]} sort={byName} onSortChange={onSortChange} onOpen={onOpen} />);

    await userEvent.click(screen.getByText(product.name));
    await userEvent.click(screen.getByRole('button', { name: 'Reverse order' }));
    await userEvent.click(screen.getByRole('combobox', { name: 'Sort by' }));
    await userEvent.click(screen.getByRole('option', { name: 'Stock' }));

    expect(onOpen).toHaveBeenCalledWith(product);
    expect(onSortChange).toHaveBeenNthCalledWith(1, { field: 'name', order: 'desc' });
    expect(onSortChange).toHaveBeenNthCalledWith(2, { field: 'stock', order: 'asc' });
  });
});

describe('ProductsTable', () => {
  it('shows product rows', () => {
    const product = makeProduct({ brand: 'Lavanda', category: 'soap' });
    render(<ProductsTable products={[product]} sort={byName} onSortChange={vi.fn()} onOpen={vi.fn()} />);

    expect(screen.getByText('Мило лавандове')).toBeInTheDocument();
    expect(screen.getByText('Lavanda')).toBeInTheDocument();
    expect(screen.getByText('soap')).toBeInTheDocument();
    expect(screen.getByText('SKU-1')).toBeInTheDocument();
    expect(screen.getByText(/50.00 UAH/)).toBeInTheDocument();
  });

  it('shows a placeholder when the list is empty', () => {
    render(<ProductsTable products={[]} sort={byName} onSortChange={vi.fn()} onOpen={vi.fn()} />);

    expect(screen.getByText('No products found')).toBeInTheDocument();
  });

  it('marks the sorted column', () => {
    render(<ProductsTable products={[makeProduct()]} sort={byName} onSortChange={vi.fn()} onOpen={vi.fn()} />);

    expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute('aria-sort', 'ascending');
    expect(screen.getByRole('columnheader', { name: /Price/ })).toHaveAttribute('aria-sort', 'none');
  });

  it('sorts by a new column ascending, then flips the active one', async () => {
    const onSortChange = vi.fn();
    render(<ProductsTable products={[makeProduct()]} sort={byName} onSortChange={onSortChange} onOpen={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: /Stock/ }));
    await userEvent.click(screen.getByRole('button', { name: /Name/ }));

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

    expect(screen.getByRole('columnheader', { name: /Cost/ })).toBeInTheDocument();
    expect(screen.getByText(/30.00 UAH/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Cost/ }));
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

    expect(screen.queryByRole('columnheader', { name: /Cost/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Cost/ })).not.toBeInTheDocument();
    expect(screen.getAllByRole('columnheader')).toHaveLength(6);
    expect(screen.getByRole('columnheader', { name: /Price/ })).toBeInTheDocument();
    expect(screen.getByText(/50.00 UAH/)).toBeInTheDocument();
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

    expect(screen.queryByText(/30.00 UAH/)).not.toBeInTheDocument();
  });
});

describe('ProductsTable texts', () => {
  it('Ukrainian headers, empty text and money format', () => {
    const { unmount } = render(
      <ProductsTable products={[makeProduct()]} sort={byName} onSortChange={vi.fn()} onOpen={vi.fn()} />,
      { language: 'uk' },
    );

    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent);
    expect(headers).toEqual(['Артикул', 'Назва', 'Бренд', 'Категорія', 'Закупівля', 'Ціна', 'Залишок']);
    expect(screen.getByText(/50,00 грн/)).toBeInTheDocument();
    unmount();

    render(<ProductsTable products={[]} sort={byName} onSortChange={vi.fn()} onOpen={vi.fn()} />, {
      language: 'uk',
    });
    expect(screen.getByText('Товарів не знайдено')).toBeInTheDocument();
  });
});
