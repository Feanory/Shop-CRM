import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeProduct } from '../test/fixtures';
import { render } from '../test/render';
import { productToFormValues } from '../utils/productForm';
import { ProductForm } from './ProductForm';

const fillRequiredFields = async () => {
  await userEvent.type(screen.getByLabelText(/SKU/), 'A1');
  await userEvent.type(screen.getByLabelText(/Name/), 'Мило');
  await userEvent.type(screen.getByLabelText(/Retail price/), '49.9');
};

const submit = (label = 'Add product') => userEvent.click(screen.getByRole('button', { name: label }));

describe('ProductForm', () => {
  it('submits the product and clears the form when saved', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<ProductForm onSubmit={onSubmit} />);

    await fillRequiredFields();
    await userEvent.type(screen.getByLabelText(/Purchase price/), '30');
    await userEvent.type(screen.getByPlaceholderText('Enter after each one'), 'лаванда{Enter}мед{Enter}');
    await submit();

    expect(onSubmit).toHaveBeenCalledWith({
      sku: 'A1',
      name: 'Мило',
      barcode: null,
      brand: null,
      category: null,
      purchasePrice: 30,
      retailPrice: 49.9,
      minStock: 0,
      scentNotes: ['лаванда', 'мед'],
    });
    expect(screen.getByLabelText(/SKU/)).toHaveValue('');
  });

  it('keeps the input when saving failed', async () => {
    const onSubmit = vi.fn().mockResolvedValue(false);
    render(<ProductForm onSubmit={onSubmit} />);

    await fillRequiredFields();
    await submit();

    expect(screen.getByLabelText(/SKU/)).toHaveValue('A1');
  });

  it('shows validation errors instead of submitting', async () => {
    const onSubmit = vi.fn();
    render(<ProductForm onSubmit={onSubmit} />);

    await submit();

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Enter the SKU')).toBeInTheDocument();
    expect(screen.getByText('Enter the name')).toBeInTheDocument();
    expect(screen.getByText('Enter the price')).toBeInTheDocument();
  });

  it('edits an existing product and keeps the values after saving', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    const product = makeProduct({ category: 'soap' });
    render(
      <ProductForm
        onSubmit={onSubmit}
        initialValues={productToFormValues(product)}
        submitLabel="Save"
        resetOnSuccess={false}
      />,
    );

    const name = screen.getByLabelText(/Name/);
    await userEvent.clear(name);
    await userEvent.type(name, 'Мило трояндове');
    await submit('Save');

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ sku: 'SKU-1', name: 'Мило трояндове', category: 'soap', retailPrice: 50 }),
    );
    expect(screen.getByLabelText(/Name/)).toHaveValue('Мило трояндове');
  });

  it('AC-12: showCost={false} has no purchase price field and the body has no purchasePrice key', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<ProductForm onSubmit={onSubmit} showCost={false} />);

    expect(screen.queryByLabelText(/Purchase price/)).not.toBeInTheDocument();
    await fillRequiredFields();
    await submit();

    expect(onSubmit).toHaveBeenCalledTimes(1);
    const body = onSubmit.mock.calls[0][0];
    expect('purchasePrice' in body).toBe(false);
    expect(body).toMatchObject({ sku: 'A1', name: 'Мило', retailPrice: 49.9 });
  });

  it('AC-12: showCost defaults to true (field shown)', () => {
    render(<ProductForm onSubmit={vi.fn()} />);

    expect(screen.getByLabelText(/Purchase price/)).toBeInTheDocument();
  });

  it('field labels and hints in English', () => {
    render(<ProductForm onSubmit={vi.fn()} />);

    for (const label of [
      'SKU',
      'Name',
      'Barcode',
      'Brand',
      'Category',
      'Min. stock',
      'Purchase price, UAH',
      'Retail price, UAH',
      'Scent notes',
    ]) {
      expect(screen.getAllByLabelText(new RegExp(`^${label}`)).length).toBeGreaterThan(0);
    }
    expect(screen.getByText('Below this the product is in the “Running out” report')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add product' })).toBeInTheDocument();
  });

  it('Ukrainian labels, hints and validation errors', async () => {
    const onSubmit = vi.fn();
    render(<ProductForm onSubmit={onSubmit} />, { language: 'uk' });

    for (const label of [
      'Артикул',
      'Назва',
      'Штрихкод',
      'Бренд',
      'Категорія',
      'Мін. залишок',
      'Закупівельна ціна, грн',
      'Роздрібна ціна, грн',
      'Ноти аромату',
    ]) {
      expect(screen.getAllByLabelText(new RegExp(`^${label}`)).length).toBeGreaterThan(0);
    }
    expect(screen.getByText('Нижче — товар у звіті «Закінчується»')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter після кожної')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Додати товар' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Вкажіть артикул')).toBeInTheDocument();
    expect(screen.getByText('Вкажіть назву')).toBeInTheDocument();
    expect(screen.getByText('Вкажіть ціну')).toBeInTheDocument();
  });
});
