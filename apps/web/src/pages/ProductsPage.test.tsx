import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createProduct, getProducts } from '../api/products';
import { makeProduct } from '../test/fixtures';
import { render } from '../test/render';
import { notifyError, notifySuccess } from '../utils/notify';
import { ProductsPage } from './ProductsPage';

vi.mock('../api/products', () => ({ getProducts: vi.fn(), createProduct: vi.fn() }));
vi.mock('../utils/notify', () => ({ notifyError: vi.fn(), notifySuccess: vi.fn() }));

const fillAndSubmitForm = async (name: string) => {
  await userEvent.type(screen.getByLabelText(/Артикул/), 'C1');
  await userEvent.type(screen.getByLabelText(/Назва/), name);
  await userEvent.type(screen.getByLabelText(/Ціна/), '99');
  await userEvent.click(screen.getByRole('button', { name: 'Додати товар' }));
};

beforeEach(() => {
  vi.mocked(getProducts).mockReset().mockResolvedValue([makeProduct({ name: 'Мило' })]);
  vi.mocked(createProduct).mockReset().mockResolvedValue(makeProduct());
  vi.mocked(notifyError).mockReset();
  vi.mocked(notifySuccess).mockReset();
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

  it('creates a product, reloads the list and confirms', async () => {
    render(<ProductsPage />);
    await screen.findByText('Мило');
    vi.mocked(getProducts).mockResolvedValue([makeProduct({ id: 2, name: 'Новий крем' })]);

    await fillAndSubmitForm('Новий крем');

    expect(createProduct).toHaveBeenCalledWith(expect.objectContaining({ sku: 'C1', retailPrice: 99 }));
    expect(await screen.findByText('Новий крем', { selector: 'td' })).toBeInTheDocument();
    expect(notifySuccess).toHaveBeenCalledWith('Товар «Новий крем» додано');
  });

  it('shows the API error when creating fails', async () => {
    const error = new Error('sku already exists');
    vi.mocked(createProduct).mockRejectedValue(error);
    render(<ProductsPage />);
    await screen.findByText('Мило');

    await fillAndSubmitForm('Крем');

    expect(notifyError).toHaveBeenCalledWith(error);
  });
});
