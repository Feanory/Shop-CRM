import type { SaleDetail, SaleDetailItem } from '@crm/shared';
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { i18n } from '../i18n';
import { render } from '../test/render';
import { ReturnForm } from './ReturnForm';

const makeItem = (overrides: Partial<SaleDetailItem>): SaleDetailItem => ({
  id: 1,
  productId: 10,
  productName: 'Помада',
  sku: 'P-1',
  quantity: 2,
  returnedQuantity: 0,
  price: '100.00',
  discount: '0.00',
  amount: '200.00',
  ...overrides,
});

const makeSale = (overrides: Partial<SaleDetail> = {}): SaleDetail => ({
  id: 101,
  createdAt: '2026-11-30T10:00:00.000Z',
  source: 'POS',
  subtotal: '300.00',
  discount: '0.00',
  total: '300.00',
  paymentMethod: 'CARD',
  fiscalStatus: 'FISCALIZED',
  fiscalId: 'abc',
  sellerName: null,
  customerPhone: null,
  returnStatus: 'NONE',
  returnable: true,
  items: [
    makeItem({ id: 1, productName: 'Помада', quantity: 2, amount: '200.00' }),
    makeItem({ id: 2, productId: 11, productName: 'Крем', sku: 'C-1', quantity: 1, amount: '100.00' }),
  ],
  returns: [],
  ...overrides,
});

const confirmButton = () => screen.getByRole('button', { name: 'Confirm' });

describe('ReturnForm', () => {
  it('AC-9: "Return all" fills the maximums and shows the total 300.00', async () => {
    render(<ReturnForm sale={makeSale()} onSubmit={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: 'Return all' }));

    expect(screen.getByLabelText(/Помада/)).toHaveValue('2');
    expect(screen.getByLabelText(/Крем/)).toHaveValue('1');
    expect(screen.getByText(/300\.00/)).toBeInTheDocument();
    expect(confirmButton()).toBeEnabled();
  });

  it('AC-9: the total follows the entered quantity', async () => {
    render(<ReturnForm sale={makeSale()} onSubmit={vi.fn()} />);

    await userEvent.clear(screen.getByLabelText(/Помада/));
    await userEvent.type(screen.getByLabelText(/Помада/), '1');

    expect(screen.getByText(/100\.00/)).toBeInTheDocument();
  });

  it('AC-9: "Return all" takes only what is left of a partly returned item', async () => {
    const sale = makeSale({
      items: [makeItem({ id: 1, quantity: 3, returnedQuantity: 1, amount: '300.00' })],
    });
    render(<ReturnForm sale={sale} onSubmit={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: 'Return all' }));

    expect(screen.getByLabelText(/Помада/)).toHaveValue('2');
    expect(screen.getByText(/200\.00/)).toBeInTheDocument();
  });

  it('AC-9: shows the payment method as plain text', () => {
    render(<ReturnForm sale={makeSale({ paymentMethod: 'CARD' })} onSubmit={vi.fn()} />);

    expect(screen.getByText('Refund method: Card')).toBeInTheDocument();
  });

  it('AC-9: shows cash for a cash sale', () => {
    render(<ReturnForm sale={makeSale({ paymentMethod: 'CASH' })} onSubmit={vi.fn()} />);

    expect(screen.getByText('Refund method: Cash')).toBeInTheDocument();
  });

  it('AC-10: a field does not accept more than the remaining quantity', async () => {
    render(<ReturnForm sale={makeSale()} onSubmit={vi.fn()} />);
    const field = screen.getByLabelText(/Помада/);

    await userEvent.clear(field);
    await userEvent.type(field, '5');
    await userEvent.tab();

    expect(Number((field as HTMLInputElement).value)).toBeLessThanOrEqual(2);
  });

  it('AC-10: a field keeps the maximum while still focused, and the total uses it', async () => {
    render(<ReturnForm sale={makeSale()} onSubmit={vi.fn()} />);
    const field = screen.getByLabelText(/Помада/);

    await userEvent.clear(field);
    await userEvent.type(field, '5');

    expect(field).toHaveFocus();
    expect(field).toHaveValue('2');
    expect(screen.getByText(/Total to refund/)).toHaveTextContent('200.00');
  });

  it('AC-10: pressing Enter after an oversized entry sends at most the remaining quantity', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<ReturnForm sale={makeSale()} onSubmit={onSubmit} />);
    const field = screen.getByLabelText(/Помада/);

    await userEvent.clear(field);
    await userEvent.type(field, '5{Enter}');

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0].items).toEqual([{ saleItemId: 1, quantity: 2 }]);
  });

  it('AC-10: a field does not accept fractions', async () => {
    render(<ReturnForm sale={makeSale()} onSubmit={vi.fn()} />);
    const field = screen.getByLabelText(/Помада/);

    await userEvent.clear(field);
    await userEvent.type(field, '1.5');
    await userEvent.tab();

    expect(Number.isInteger(Number((field as HTMLInputElement).value))).toBe(true);
  });

  it('AC-10: a fully returned item is disabled', () => {
    const sale = makeSale({
      items: [
        makeItem({ id: 1, productName: 'Помада', quantity: 2, returnedQuantity: 2 }),
        makeItem({ id: 2, productName: 'Крем', quantity: 1 }),
      ],
    });
    render(<ReturnForm sale={sale} onSubmit={vi.fn()} />);

    expect(screen.getByLabelText(/Помада/)).toBeDisabled();
    expect(screen.getByLabelText(/Крем/)).toBeEnabled();
  });

  it('AC-11: "Confirm" is disabled while every quantity is 0', async () => {
    const onSubmit = vi.fn();
    render(<ReturnForm sale={makeSale()} onSubmit={onSubmit} />);

    expect(confirmButton()).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: 'Return all' }));
    expect(confirmButton()).toBeEnabled();

    await userEvent.clear(screen.getByLabelText(/Помада/));
    await userEvent.type(screen.getByLabelText(/Помада/), '0');
    await userEvent.clear(screen.getByLabelText(/Крем/));
    await userEvent.type(screen.getByLabelText(/Крем/), '0');
    expect(confirmButton()).toBeDisabled();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('AC-18: the comment field is capped at 500 characters', async () => {
    render(<ReturnForm sale={makeSale()} onSubmit={vi.fn()} />);
    const comment = screen.getByLabelText(/Comment/);

    expect(comment).toHaveAttribute('maxlength', '500');

    await userEvent.click(comment);
    await userEvent.paste('a'.repeat(501));

    expect(comment).toHaveValue('a'.repeat(500));
  });

  it('AC-12: onSubmit gets only the non-zero items and the comment', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<ReturnForm sale={makeSale()} onSubmit={onSubmit} />);

    await userEvent.clear(screen.getByLabelText(/Помада/));
    await userEvent.type(screen.getByLabelText(/Помада/), '1');
    await userEvent.type(screen.getByLabelText(/Comment/), 'брак');
    await userEvent.click(confirmButton());

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({
      items: [{ saleItemId: 1, quantity: 1 }],
      comment: 'брак',
    });
  });

  it('AC-18: the comment is left out of the request when empty', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<ReturnForm sale={makeSale()} onSubmit={onSubmit} />);

    await userEvent.click(screen.getByRole('button', { name: 'Return all' }));
    await userEvent.click(confirmButton());

    const request = onSubmit.mock.calls[0][0];
    expect(request.items).toEqual([
      { saleItemId: 1, quantity: 2 },
      { saleItemId: 2, quantity: 1 },
    ]);
    expect(request.comment === undefined || request.comment === '').toBe(true);
  });

  it('does not send fully returned items', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    const sale = makeSale({
      items: [
        makeItem({ id: 1, productName: 'Помада', quantity: 2, returnedQuantity: 2 }),
        makeItem({ id: 2, productName: 'Крем', quantity: 1 }),
      ],
    });
    render(<ReturnForm sale={sale} onSubmit={onSubmit} />);

    await userEvent.click(screen.getByRole('button', { name: 'Return all' }));
    await userEvent.click(confirmButton());

    expect(onSubmit.mock.calls[0][0].items).toEqual([{ saleItemId: 2, quantity: 1 }]);
  });

  it('"Confirm" is disabled while the request is running', async () => {
    let finish: (ok: boolean) => void = () => undefined;
    const onSubmit = vi.fn().mockReturnValue(
      new Promise<boolean>((resolve) => {
        finish = resolve;
      }),
    );
    render(<ReturnForm sale={makeSale()} onSubmit={onSubmit} />);

    await userEvent.click(screen.getByRole('button', { name: 'Return all' }));
    await userEvent.click(confirmButton());

    expect(confirmButton()).toBeDisabled();
    finish(true);
  });

  it('AC-9: shows the English labels, the remaining quantity and the total', () => {
    const sale = makeSale({
      items: [makeItem({ id: 1, productName: 'Помада', quantity: 3, returnedQuantity: 1 })],
    });
    render(<ReturnForm sale={sale} onSubmit={vi.fn()} />);

    expect(screen.getByLabelText('Помада (max. 2)')).toBeInTheDocument();
    expect(screen.getByLabelText('Comment')).toBeInTheDocument();
    expect(screen.getByText('Total to refund: 0.00 UAH')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Return all' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeInTheDocument();
  });

  it('shows the Ukrainian texts', async () => {
    render(<ReturnForm sale={makeSale()} onSubmit={vi.fn()} />, { language: 'uk' });

    expect(screen.getByLabelText('Помада (макс. 2)')).toBeInTheDocument();
    expect(screen.getByLabelText('Коментар')).toBeInTheDocument();
    expect(screen.getByText('Спосіб повернення: Картка')).toBeInTheDocument();
    expect(screen.getByText('Разом до повернення: 0,00 грн')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Повернути все' }));

    expect(screen.getByText('Разом до повернення: 300,00 грн')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Підтвердити' })).toBeEnabled();
  });

  it('typed quantities and comment survive a language switch', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<ReturnForm sale={makeSale()} onSubmit={onSubmit} />);

    await userEvent.clear(screen.getByLabelText(/Помада/));
    await userEvent.type(screen.getByLabelText(/Помада/), '1');
    await userEvent.type(screen.getByLabelText('Comment'), 'брак');

    await act(async () => {
      await i18n.changeLanguage('uk');
    });

    expect(screen.getByLabelText('Помада (макс. 2)')).toHaveValue('1');
    expect(screen.getByLabelText('Коментар')).toHaveValue('брак');
    expect(screen.getByText('Разом до повернення: 100,00 грн')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Підтвердити' }));
    expect(onSubmit).toHaveBeenCalledWith({ items: [{ saleItemId: 1, quantity: 1 }], comment: 'брак' });
  });

  it.each(['{{x}}', '$t(a)', 'A & <b>'])('keeps the product name "%s" literal in the label', (name) => {
    const sale = makeSale({ items: [makeItem({ id: 1, productName: name, quantity: 2 })] });
    render(<ReturnForm sale={sale} onSubmit={vi.fn()} />);

    expect(screen.getByLabelText(`${name} (max. 2)`)).toBeInTheDocument();
  });
});
