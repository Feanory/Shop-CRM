import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { emptyProductFilters, ProductFilters } from './ProductFilters';

const options = {
  brands: [
    { value: 'BBW', count: 793 },
    { value: 'VS', count: 20 },
  ],
  categories: [{ value: 'gel', count: 109 }],
};

describe('ProductFilters', () => {
  it('reports search text changes', async () => {
    const onChange = vi.fn();
    render(<ProductFilters values={emptyProductFilters} options={options} onChange={onChange} />);

    await userEvent.type(screen.getByLabelText('Search'), 'a');

    expect(onChange).toHaveBeenCalledWith({ ...emptyProductFilters, q: 'a' });
  });

  it('lists brands with counts and reports the choice', async () => {
    const onChange = vi.fn();
    render(<ProductFilters values={emptyProductFilters} options={options} onChange={onChange} />);

    await userEvent.click(screen.getByRole('combobox', { name: 'Brand' }));
    await userEvent.click(await screen.findByRole('option', { name: 'VS (20)' }));

    expect(onChange).toHaveBeenCalledWith({ ...emptyProductFilters, brand: 'VS' });
  });

  it('switches the stock filter', async () => {
    const onChange = vi.fn();
    render(<ProductFilters values={emptyProductFilters} options={options} onChange={onChange} />);

    await userEvent.click(screen.getByText('Out of stock'));

    expect(onChange).toHaveBeenCalledWith({ ...emptyProductFilters, stock: 'out' });
  });

  it('shows the reset button only when something is filtered', async () => {
    const onChange = vi.fn();
    const { rerender } = render(<ProductFilters values={emptyProductFilters} options={options} onChange={onChange} />);
    expect(screen.queryByRole('button', { name: 'Reset' })).not.toBeInTheDocument();

    rerender(
      <ProductFilters values={{ ...emptyProductFilters, brand: 'BBW' }} options={options} onChange={onChange} />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Reset' }));

    expect(onChange).toHaveBeenCalledWith(emptyProductFilters);
  });

  it('texts in English', async () => {
    render(<ProductFilters values={emptyProductFilters} options={options} onChange={vi.fn()} />);

    expect(screen.getByPlaceholderText('Search: name, brand, SKU, barcode')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Brand')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Category')).toBeInTheDocument();
    const stock = screen.getByLabelText('Stock');
    for (const label of ['All', 'In stock', 'Low', 'Out of stock']) {
      expect(within(stock).getByText(label)).toBeInTheDocument();
    }
    const status = screen.getByLabelText('Status');
    expect(within(status).getByText('Active')).toBeInTheDocument();
    expect(within(status).getByText('Archived')).toBeInTheDocument();
  });

  it('"Not found" for a brand search without a match', async () => {
    render(<ProductFilters values={emptyProductFilters} options={options} onChange={vi.fn()} />);

    await userEvent.type(screen.getByRole('combobox', { name: 'Brand' }), 'zzz');

    expect(await screen.findByText('Not found')).toBeInTheDocument();
  });

  it('texts in Ukrainian', async () => {
    const onChange = vi.fn();
    render(<ProductFilters values={{ ...emptyProductFilters, brand: 'BBW' }} options={options} onChange={onChange} />, {
      language: 'uk',
    });

    expect(screen.getByPlaceholderText('Пошук: назва, бренд, артикул, штрихкод')).toBeInTheDocument();
    expect(screen.getByLabelText('Пошук')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Категорія')).toBeInTheDocument();
    const stock = screen.getByLabelText('Залишок');
    for (const label of ['Усі', 'В наявності', 'Мало', 'Немає']) {
      expect(within(stock).getByText(label)).toBeInTheDocument();
    }
    const status = screen.getByLabelText('Статус');
    expect(within(status).getByText('Активні')).toBeInTheDocument();
    expect(within(status).getByText('Архів')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Скинути' }));
    expect(onChange).toHaveBeenCalledWith(emptyProductFilters);
  });
});
