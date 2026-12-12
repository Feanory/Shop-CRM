import { screen } from '@testing-library/react';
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

    await userEvent.type(screen.getByLabelText('Пошук'), 'a');

    expect(onChange).toHaveBeenCalledWith({ ...emptyProductFilters, q: 'a' });
  });

  it('lists brands with counts and reports the choice', async () => {
    const onChange = vi.fn();
    render(<ProductFilters values={emptyProductFilters} options={options} onChange={onChange} />);

    await userEvent.click(screen.getByRole('combobox', { name: 'Бренд' }));
    await userEvent.click(await screen.findByRole('option', { name: 'VS (20)' }));

    expect(onChange).toHaveBeenCalledWith({ ...emptyProductFilters, brand: 'VS' });
  });

  it('switches the stock filter', async () => {
    const onChange = vi.fn();
    render(<ProductFilters values={emptyProductFilters} options={options} onChange={onChange} />);

    await userEvent.click(screen.getByText('Немає'));

    expect(onChange).toHaveBeenCalledWith({ ...emptyProductFilters, stock: 'out' });
  });

  it('shows the reset button only when something is filtered', async () => {
    const onChange = vi.fn();
    const { rerender } = render(<ProductFilters values={emptyProductFilters} options={options} onChange={onChange} />);
    expect(screen.queryByRole('button', { name: 'Скинути' })).not.toBeInTheDocument();

    rerender(
      <ProductFilters values={{ ...emptyProductFilters, brand: 'BBW' }} options={options} onChange={onChange} />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Скинути' }));

    expect(onChange).toHaveBeenCalledWith(emptyProductFilters);
  });
});
