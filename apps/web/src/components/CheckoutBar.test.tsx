import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { CheckoutBar } from './CheckoutBar';

const renderBar = (props: Partial<Parameters<typeof CheckoutBar>[0]> = {}) => {
  const allProps = {
    phone: '',
    onPhoneChange: vi.fn(),
    subtotal: 150,
    discount: { mode: 'percent' as const, value: 0 },
    onDiscountChange: vi.fn(),
    disabled: false,
    paying: false,
    onPay: vi.fn(),
    ...props,
  };
  render(<CheckoutBar {...allProps} />);
  return allProps;
};

describe('CheckoutBar', () => {
  it('shows the total without a discount breakdown', () => {
    renderBar({ subtotal: 150 });

    expect(screen.getByText(/Разом:/)).toHaveTextContent(/150,00 грн/);
    expect(screen.queryByText(/Знижка:/)).not.toBeInTheDocument();
  });

  it('shows the sum, the discount and the total after a discount', () => {
    renderBar({ subtotal: 200, discount: { mode: 'percent', value: 10 } });

    expect(screen.getByText(/Сума:/)).toHaveTextContent(/200,00 грн/);
    expect(screen.getByText(/Знижка:/)).toHaveTextContent(/20,00 грн/);
    expect(screen.getByText(/Разом:/)).toHaveTextContent(/180,00 грн/);
  });

  it('blocks payment when the discount exceeds the sum', () => {
    renderBar({ subtotal: 100, discount: { mode: 'amount', value: 150 } });

    expect(screen.getByText('Знижка більша за суму')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Готівка/ })).toBeDisabled();
    expect(screen.getByText(/Разом:/)).toHaveTextContent(/100,00 грн/);
  });

  it('pays by cash or card', async () => {
    const { onPay } = renderBar();

    await userEvent.click(screen.getByRole('button', { name: /Готівка/ }));
    await userEvent.click(screen.getByRole('button', { name: /Картка/ }));

    expect(onPay).toHaveBeenNthCalledWith(1, 'CASH');
    expect(onPay).toHaveBeenNthCalledWith(2, 'CARD');
  });

  it('disables payment buttons', () => {
    renderBar({ disabled: true });

    expect(screen.getByRole('button', { name: /Готівка/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Картка/ })).toBeDisabled();
  });

  it('blocks a second click while paying', async () => {
    const { onPay } = renderBar({ paying: true });

    await userEvent.click(screen.getByRole('button', { name: /Готівка/ }));

    expect(onPay).not.toHaveBeenCalled();
  });

  it('reports phone changes', async () => {
    const { onPhoneChange } = renderBar();

    await userEvent.type(screen.getByPlaceholderText(/Телефон/), '0');

    expect(onPhoneChange).toHaveBeenCalledWith('0');
  });
});
