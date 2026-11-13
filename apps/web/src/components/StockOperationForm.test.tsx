import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeProduct } from '../test/fixtures';
import { render } from '../test/render';
import { StockOperationForm } from './StockOperationForm';

const product = makeProduct({ stock: 10, purchasePrice: '30.00' });

describe('StockOperationForm', () => {
  it('receipt: submits quantity, unit cost and note and shows the new stock', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<StockOperationForm operation="receipt" product={product} onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText(/Кількість/), '5');
    expect(screen.getByText(/буде:/)).toHaveTextContent('Зараз: 10 шт. → буде: 15 шт.');
    await userEvent.type(screen.getByLabelText(/Коментар/), 'накладна 12');
    await userEvent.click(screen.getByRole('button', { name: 'Оприбуткувати' }));

    expect(onSubmit).toHaveBeenCalledWith({ quantity: 5, unitCost: 30, note: 'накладна 12' });
  });

  it('write-off: needs a reason and joins it with the comment', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<StockOperationForm operation="writeOff" product={product} onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText(/Кількість/), '2');
    await userEvent.click(screen.getByRole('button', { name: 'Списати' }));
    expect(screen.getByText('Оберіть причину')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('combobox', { name: /Причина/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Тестер' }));
    await userEvent.type(screen.getByLabelText(/Коментар/), 'відкрили');
    await userEvent.click(screen.getByRole('button', { name: 'Списати' }));

    expect(onSubmit).toHaveBeenCalledWith({ quantity: 2, note: 'Тестер: відкрили' });
  });

  it('write-off: cannot remove more than in stock', async () => {
    const onSubmit = vi.fn();
    render(<StockOperationForm operation="writeOff" product={product} onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText(/Кількість/), '11');
    await userEvent.click(screen.getByRole('button', { name: 'Списати' }));

    expect(screen.getByText('На складі лише 10')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('inventory: starts from the current stock and accepts zero', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<StockOperationForm operation="inventory" product={product} onSubmit={onSubmit} />);

    const count = screen.getByLabelText(/Фактична кількість/);
    expect(count).toHaveValue('10');
    await userEvent.clear(count);
    await userEvent.type(count, '0');
    await userEvent.click(screen.getByRole('button', { name: 'Зберегти залишок' }));

    expect(onSubmit).toHaveBeenCalledWith({ quantity: 0, note: '' });
  });
});
