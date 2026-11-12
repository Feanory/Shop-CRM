import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ProductForm } from './ProductForm';

async function fillRequiredFields() {
  await userEvent.type(screen.getByPlaceholderText('Артикул'), 'A1');
  await userEvent.type(screen.getByPlaceholderText('Назва'), 'Мило');
  await userEvent.type(screen.getByPlaceholderText('Ціна'), '49.9');
}

describe('ProductForm', () => {
  it('submits the product and clears the form when saved', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<ProductForm onSubmit={onSubmit} />);

    await fillRequiredFields();
    await userEvent.type(screen.getByPlaceholderText('Ноти через кому'), 'лаванда, мед');
    await userEvent.click(screen.getByRole('button', { name: 'Додати' }));

    expect(onSubmit).toHaveBeenCalledWith({
      sku: 'A1',
      name: 'Мило',
      barcode: null,
      brand: null,
      retailPrice: 49.9,
      scentNotes: ['лаванда', 'мед'],
    });
    expect(screen.getByPlaceholderText('Артикул')).toHaveValue('');
  });

  it('keeps the input when saving failed', async () => {
    const onSubmit = vi.fn().mockResolvedValue(false);
    render(<ProductForm onSubmit={onSubmit} />);

    await fillRequiredFields();
    await userEvent.click(screen.getByRole('button', { name: 'Додати' }));

    expect(screen.getByPlaceholderText('Артикул')).toHaveValue('A1');
  });

  it('does not submit without required fields', async () => {
    const onSubmit = vi.fn();
    render(<ProductForm onSubmit={onSubmit} />);

    await userEvent.click(screen.getByRole('button', { name: 'Додати' }));

    expect(onSubmit).not.toHaveBeenCalled();
  });
});
