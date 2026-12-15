import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeProduct } from '../test/fixtures';
import { i18n } from '../i18n';
import { render } from '../test/render';
import { StockOperationForm } from './StockOperationForm';

const product = makeProduct({ stock: 10, purchasePrice: '30.00' });

describe('StockOperationForm', () => {
  it('receipt: submits quantity, unit cost and note and shows the new stock', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<StockOperationForm operation="receipt" product={product} onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText(/Quantity, pcs/), '5');
    expect(screen.getByText(/will be:/)).toHaveTextContent('Now: 10 pcs → will be: 15 pcs');
    await userEvent.type(screen.getByLabelText(/Comment/), 'invoice 12');
    await userEvent.click(screen.getByRole('button', { name: 'Receive' }));

    expect(onSubmit).toHaveBeenCalledWith({ quantity: 5, unitCost: 30, note: 'invoice 12' });
  });

  it('receipt: English labels and description', () => {
    render(<StockOperationForm operation="receipt" product={product} onSubmit={vi.fn()} />);

    expect(screen.getByLabelText(/Quantity, pcs/)).toBeInTheDocument();
    expect(screen.getByLabelText('Purchase price per item, UAH')).toBeInTheDocument();
    expect(screen.getByText("The product's purchase price becomes the weighted average")).toBeInTheDocument();
    expect(screen.getByLabelText('Comment (supplier, invoice no.)')).toBeInTheDocument();
  });

  it('keeps the numbers of the hint bold', async () => {
    render(<StockOperationForm operation="receipt" product={product} onSubmit={vi.fn()} />);
    await userEvent.type(screen.getByLabelText(/Quantity, pcs/), '5');

    const bold = Array.from(screen.getByText(/will be:/).querySelectorAll('b')).map((node) => node.textContent);
    expect(bold).toEqual(['10', '15']);
  });

  it('receipt: asks for the quantity', async () => {
    const onSubmit = vi.fn();
    render(<StockOperationForm operation="receipt" product={product} onSubmit={onSubmit} />);

    await userEvent.click(screen.getByRole('button', { name: 'Receive' }));
    expect(screen.getByText('Enter the quantity')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText(/Quantity, pcs/), '0');
    await userEvent.click(screen.getByRole('button', { name: 'Receive' }));
    expect(screen.getByText('Must be more than 0')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('AC-23: write-off with the reason Tester and a note stores the Ukrainian reason text', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<StockOperationForm operation="writeOff" product={product} onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText(/Quantity, pcs/), '2');
    await userEvent.click(screen.getByRole('button', { name: 'Write off' }));
    expect(screen.getByText('Choose a reason')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('combobox', { name: /Reason/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Tester' }));
    await userEvent.type(screen.getByLabelText(/Comment/), 'for the shop window');
    await userEvent.click(screen.getByRole('button', { name: 'Write off' }));

    expect(onSubmit).toHaveBeenCalledWith({ quantity: 2, note: 'Тестер: for the shop window' });
  });

  it('AC-23: write-off without a typed note stores only the reason text', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<StockOperationForm operation="writeOff" product={product} onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText(/Quantity, pcs/), '2');
    await userEvent.click(screen.getByRole('combobox', { name: /Reason/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Tester' }));
    await userEvent.click(screen.getByRole('button', { name: 'Write off' }));

    expect(onSubmit).toHaveBeenCalledWith({ quantity: 2, note: 'Тестер' });
  });

  it('AC-23: the reason list is in English', async () => {
    render(<StockOperationForm operation="writeOff" product={product} onSubmit={vi.fn()} />);

    await userEvent.click(screen.getByRole('combobox', { name: /Reason/ }));

    for (const name of ['Damaged', 'Expired', 'Tester', 'Lost / shortage', 'Gift to a customer', 'Other']) {
      expect(await screen.findByRole('option', { name })).toBeInTheDocument();
    }
  });

  it('AC-23: the reason list is in Ukrainian and stores the same text', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<StockOperationForm operation="writeOff" product={product} onSubmit={onSubmit} />, { language: 'uk' });

    await userEvent.type(screen.getByLabelText(/Кількість, шт\./), '1');
    await userEvent.click(screen.getByRole('combobox', { name: /Причина/ }));
    for (const name of [
      'Брак / пошкодження',
      'Закінчився термін придатності',
      'Тестер',
      'Втрата / нестача',
      'Подарунок клієнту',
      'Інше',
    ]) {
      expect(await screen.findByRole('option', { name })).toBeInTheDocument();
    }
    await userEvent.click(screen.getByRole('option', { name: 'Брак / пошкодження' }));
    await userEvent.type(screen.getByLabelText('Коментар'), 'флакон');
    await userEvent.click(screen.getByRole('button', { name: 'Списати' }));

    expect(onSubmit).toHaveBeenCalledWith({ quantity: 1, note: 'Брак / пошкодження: флакон' });
  });

  it('a chosen reason survives a language switch and is shown in the new language', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<StockOperationForm operation="writeOff" product={product} onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText(/Quantity, pcs/), '1');
    await userEvent.click(screen.getByRole('combobox', { name: /Reason/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Lost / shortage' }));
    expect(screen.getByRole('combobox', { name: /Reason/ })).toHaveValue('Lost / shortage');

    await act(async () => {
      await i18n.changeLanguage('uk');
    });

    expect(screen.getByRole('combobox', { name: /Причина/ })).toHaveValue('Втрата / нестача');
    await userEvent.click(screen.getByRole('button', { name: 'Списати' }));
    expect(onSubmit).toHaveBeenCalledWith({ quantity: 1, note: 'Втрата / нестача' });
  });

  it('write-off: cannot remove more than in stock', async () => {
    const onSubmit = vi.fn();
    render(<StockOperationForm operation="writeOff" product={product} onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText(/Quantity, pcs/), '11');
    await userEvent.click(screen.getByRole('button', { name: 'Write off' }));

    expect(screen.getByText('Only 10 in stock')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('write-off: shows the Ukrainian stock error', async () => {
    render(<StockOperationForm operation="writeOff" product={makeProduct({ stock: 5 })} onSubmit={vi.fn()} />, {
      language: 'uk',
    });

    await userEvent.type(screen.getByLabelText(/Кількість, шт\./), '6');
    await userEvent.click(screen.getByRole('button', { name: 'Списати' }));

    expect(screen.getByText('На складі лише 5')).toBeInTheDocument();
  });

  it('write-off: shows the hint with the stock going down', async () => {
    render(<StockOperationForm operation="writeOff" product={makeProduct({ stock: 5 })} onSubmit={vi.fn()} />);

    await userEvent.type(screen.getByLabelText(/Quantity, pcs/), '2');

    expect(screen.getByText(/will be:/)).toHaveTextContent('Now: 5 pcs → will be: 3 pcs');
  });

  it('shows the Ukrainian hint', async () => {
    render(<StockOperationForm operation="writeOff" product={makeProduct({ stock: 5 })} onSubmit={vi.fn()} />, {
      language: 'uk',
    });

    await userEvent.type(screen.getByLabelText(/Кількість, шт\./), '2');

    expect(screen.getByText(/буде:/)).toHaveTextContent('Зараз: 5 шт. → буде: 3 шт.');
  });

  it('inventory: starts from the current stock and accepts zero', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<StockOperationForm operation="inventory" product={product} onSubmit={onSubmit} />);

    const count = screen.getByLabelText(/Counted quantity/);
    expect(count).toHaveValue('10');
    await userEvent.clear(count);
    await userEvent.type(count, '0');
    await userEvent.click(screen.getByRole('button', { name: 'Save stock' }));

    expect(onSubmit).toHaveBeenCalledWith({ quantity: 0, note: '' });
  });

  it('inventory: rejects a negative count', async () => {
    const onSubmit = vi.fn();
    render(<StockOperationForm operation="inventory" product={product} onSubmit={onSubmit} />);

    const count = screen.getByLabelText(/Counted quantity/);
    await userEvent.clear(count);
    // Enter submits without a blur; on blur the input would clamp the value to 0.
    await userEvent.type(count, '-1{Enter}');

    expect(screen.getByText('Cannot be less than 0')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('shows the Ukrainian labels and buttons of every operation', () => {
    const { unmount } = render(<StockOperationForm operation="receipt" product={product} onSubmit={vi.fn()} />, {
      language: 'uk',
    });
    expect(screen.getByLabelText('Ціна закупівлі за шт., грн')).toBeInTheDocument();
    expect(screen.getByText('Закупівельна ціна товару стане середньозваженою')).toBeInTheDocument();
    expect(screen.getByLabelText('Коментар (постачальник, № накладної)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Оприбуткувати' })).toBeInTheDocument();
    unmount();

    render(<StockOperationForm operation="inventory" product={product} onSubmit={vi.fn()} />, { language: 'uk' });
    expect(screen.getByLabelText(/Фактична кількість/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Зберегти залишок' })).toBeInTheDocument();
  });
});
