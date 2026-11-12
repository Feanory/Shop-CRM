import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createProduct, getProducts } from '../api/products';
import { makeProduct } from '../test/fixtures';
import { ProductsPage } from './ProductsPage';

vi.mock('../api/products', () => ({ getProducts: vi.fn(), createProduct: vi.fn() }));

beforeEach(() => {
  vi.mocked(getProducts).mockReset().mockResolvedValue([makeProduct({ name: 'Мило' })]);
  vi.mocked(createProduct).mockReset().mockResolvedValue(makeProduct());
});

describe('ProductsPage', () => {
  it('loads and shows products', async () => {
    render(<ProductsPage />);

    expect(await screen.findByText('Мило')).toBeInTheDocument();
    expect(getProducts).toHaveBeenCalledWith('');
  });

  it('searches after typing stops', async () => {
    render(<ProductsPage />);
    await screen.findByText('Мило');

    await userEvent.type(screen.getByPlaceholderText(/Пошук/), 'крем');

    await vi.waitFor(() => expect(getProducts).toHaveBeenLastCalledWith('крем'));
    // One request for the first load and one for the search, not one per letter.
    expect(getProducts).toHaveBeenCalledTimes(2);
  });

  it('creates a product and reloads the list', async () => {
    render(<ProductsPage />);
    await screen.findByText('Мило');
    vi.mocked(getProducts).mockResolvedValue([makeProduct({ id: 2, name: 'Новий крем' })]);

    await userEvent.type(screen.getByPlaceholderText('Артикул'), 'C1');
    await userEvent.type(screen.getByPlaceholderText('Назва'), 'Новий крем');
    await userEvent.type(screen.getByPlaceholderText('Ціна'), '99');
    await userEvent.click(screen.getByRole('button', { name: 'Додати' }));

    expect(createProduct).toHaveBeenCalledWith(expect.objectContaining({ sku: 'C1', retailPrice: 99 }));
    expect(await screen.findByText('Новий крем')).toBeInTheDocument();
  });

  it('shows the API error when creating fails', async () => {
    vi.mocked(createProduct).mockRejectedValue(new Error('sku already exists'));
    render(<ProductsPage />);
    await screen.findByText('Мило');

    await userEvent.type(screen.getByPlaceholderText('Артикул'), 'C1');
    await userEvent.type(screen.getByPlaceholderText('Назва'), 'Крем');
    await userEvent.type(screen.getByPlaceholderText('Ціна'), '99');
    await userEvent.click(screen.getByRole('button', { name: 'Додати' }));

    expect(await screen.findByText('sku already exists')).toBeInTheDocument();
  });
});
