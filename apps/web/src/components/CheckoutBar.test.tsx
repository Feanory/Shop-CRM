import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CheckoutBar } from './CheckoutBar';

function renderBar(props: Partial<Parameters<typeof CheckoutBar>[0]> = {}) {
  const defaults = { phone: '', onPhoneChange: vi.fn(), total: 150, disabled: false, onPay: vi.fn() };
  const all = { ...defaults, ...props };
  render(<CheckoutBar {...all} />);
  return all;
}

describe('CheckoutBar', () => {
  it('shows the total', () => {
    renderBar({ total: 150 });

    expect(screen.getByText(/Разом:/)).toHaveTextContent(/150,00\s₴/);
  });

  it('pays by cash or card', async () => {
    const { onPay } = renderBar();

    await userEvent.click(screen.getByRole('button', { name: 'Готівка' }));
    await userEvent.click(screen.getByRole('button', { name: 'Картка' }));

    expect(onPay).toHaveBeenNthCalledWith(1, 'CASH');
    expect(onPay).toHaveBeenNthCalledWith(2, 'CARD');
  });

  it('disables payment buttons', () => {
    renderBar({ disabled: true });

    expect(screen.getByRole('button', { name: 'Готівка' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Картка' })).toBeDisabled();
  });

  it('reports phone changes', async () => {
    const { onPhoneChange } = renderBar();

    await userEvent.type(screen.getByPlaceholderText(/Телефон/), '0');

    expect(onPhoneChange).toHaveBeenCalledWith('0');
  });
});
