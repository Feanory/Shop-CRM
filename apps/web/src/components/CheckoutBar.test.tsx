import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { CheckoutBar } from './CheckoutBar';

const renderBar = (props: Partial<Parameters<typeof CheckoutBar>[0]> = {}, language: 'en' | 'uk' = 'en') => {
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
  render(<CheckoutBar {...allProps} />, { language });
  return allProps;
};

describe('CheckoutBar', () => {
  it('shows the total without a discount breakdown', () => {
    renderBar({ subtotal: 150 });

    expect(screen.getByText(/Total:/)).toHaveTextContent(/150.00 UAH/);
    expect(screen.queryByText(/Discount:/)).not.toBeInTheDocument();
  });

  it('shows the sum, the discount and the total after a discount', () => {
    renderBar({ subtotal: 200, discount: { mode: 'percent', value: 10 } });

    expect(screen.getByText(/Subtotal:/)).toHaveTextContent(/200.00 UAH/);
    expect(screen.getByText(/Discount:/)).toHaveTextContent(/20.00 UAH/);
    expect(screen.getByText(/Total:/)).toHaveTextContent(/180.00 UAH/);
  });

  it('blocks payment when the discount exceeds the sum', () => {
    renderBar({ subtotal: 100, discount: { mode: 'amount', value: 150 } });

    expect(screen.getByText('The discount is larger than the sum')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Cash/ })).toBeDisabled();
    expect(screen.getByText(/Total:/)).toHaveTextContent(/100.00 UAH/);
  });

  it('pays by cash or card', async () => {
    const { onPay } = renderBar();

    await userEvent.click(screen.getByRole('button', { name: /Cash/ }));
    await userEvent.click(screen.getByRole('button', { name: /Card/ }));

    expect(onPay).toHaveBeenNthCalledWith(1, 'CASH');
    expect(onPay).toHaveBeenNthCalledWith(2, 'CARD');
  });

  it('disables payment buttons', () => {
    renderBar({ disabled: true });

    expect(screen.getByRole('button', { name: /Cash/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Card/ })).toBeDisabled();
  });

  it('blocks a second click while paying', async () => {
    const { onPay } = renderBar({ paying: true });

    await userEvent.click(screen.getByRole('button', { name: /Cash/ }));

    expect(onPay).not.toHaveBeenCalled();
  });

  it('reports phone changes', async () => {
    const { onPhoneChange } = renderBar();

    await userEvent.type(screen.getByPlaceholderText(/phone/i), '0');

    expect(onPhoneChange).toHaveBeenCalledWith('0');
  });

  it('AC-3: shows the placeholder, the buttons and the breakdown in English', () => {
    renderBar({ subtotal: 200, discount: { mode: 'percent', value: 10 } });

    expect(screen.getByPlaceholderText('Customer phone (optional)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cash' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Card' })).toBeInTheDocument();
    expect(screen.getByText(/Subtotal:/).textContent).toBe('Subtotal: 200.00 UAH');
    expect(screen.getByText(/Discount:/).textContent).toBe('Discount: \u221220.00 UAH');
    expect(screen.getByText(/Total:/).textContent).toBe('Total: 180.00 UAH');
  });

  it('AC-3: shows the placeholder, the buttons and the breakdown in Ukrainian', () => {
    renderBar({ subtotal: 200, discount: { mode: 'percent', value: 10 } }, 'uk');

    expect(screen.getByPlaceholderText("Телефон клієнта (необов'язково)")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Готівка' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Картка' })).toBeInTheDocument();
    expect(screen.getByText(/Сума:/).textContent).toBe('Сума: 200,00 грн');
    expect(screen.getByText(/Знижка:/).textContent).toBe('Знижка: \u221220,00 грн');
    expect(screen.getByText(/Разом:/).textContent).toBe('Разом: 180,00 грн');
  });

  it('AC-3: shows the discount error in Ukrainian', () => {
    renderBar({ subtotal: 100, discount: { mode: 'amount', value: 150 } }, 'uk');

    expect(screen.getByText('Знижка більша за суму')).toBeInTheDocument();
  });

  it('AC-8: the total of 1234.50 reads "1 234,50 грн" in Ukrainian', () => {
    renderBar({ subtotal: 1234.5 }, 'uk');

    expect(screen.getByText(/Разом:/).textContent).toMatch(/^Разом: 1[\s\u00a0\u202f]234,50 грн$/);
  });

  it('AC-8: the total of 1234.50 reads "1,234.50 UAH" in English', () => {
    renderBar({ subtotal: 1234.5 });

    expect(screen.getByText(/Total:/).textContent).toBe('Total: 1,234.50 UAH');
  });
});
