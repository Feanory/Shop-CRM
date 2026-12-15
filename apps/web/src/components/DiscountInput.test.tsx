import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import type { CartDiscount } from '../types/cart';
import { DiscountInput } from './DiscountInput';

const renderInput = (discount: CartDiscount, error?: string) => {
  const onChange = vi.fn();
  render(<DiscountInput discount={discount} onChange={onChange} error={error} />);
  return onChange;
};

describe('DiscountInput', () => {
  it('shows no value for a zero discount', () => {
    renderInput({ mode: 'percent', value: 0 });

    expect(screen.getByRole('textbox', { name: 'Discount' })).toHaveValue('');
  });

  it('reports a typed value in the current mode', async () => {
    const onChange = renderInput({ mode: 'amount', value: 0 });

    await userEvent.type(screen.getByRole('textbox', { name: 'Discount' }), '5');

    expect(onChange).toHaveBeenLastCalledWith({ mode: 'amount', value: 5 });
  });

  it('switches the mode and keeps the value', async () => {
    const onChange = renderInput({ mode: 'percent', value: 10 });

    await userEvent.click(screen.getByText('UAH'));

    expect(onChange).toHaveBeenCalledWith({ mode: 'amount', value: 10 });
  });

  it('treats a cleared input as no discount', async () => {
    const onChange = renderInput({ mode: 'percent', value: 5 });

    await userEvent.clear(screen.getByRole('textbox', { name: 'Discount' }));

    expect(onChange).toHaveBeenLastCalledWith({ mode: 'percent', value: 0 });
  });

  it('shows the error', () => {
    renderInput({ mode: 'amount', value: 500 }, 'The discount is larger than the sum');

    expect(screen.getByText('The discount is larger than the sum')).toBeInTheDocument();
  });

  it('AC-3: has an accessible type switch and mode labels in English', () => {
    renderInput({ mode: 'percent', value: 0 });

    expect(screen.getByLabelText('Discount type')).toBeInTheDocument();
    expect(screen.getByText('%')).toBeInTheDocument();
    expect(screen.getByText('UAH')).toBeInTheDocument();
  });

  it('AC-3: shows the type switch, the modes and the label in Ukrainian', () => {
    render(<DiscountInput discount={{ mode: 'percent', value: 0 }} onChange={vi.fn()} />, { language: 'uk' });

    expect(screen.getByLabelText('Тип знижки')).toBeInTheDocument();
    expect(screen.getByText('грн')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Знижка' })).toBeInTheDocument();
  });

  it('AC-3: uses a custom label as given', () => {
    render(<DiscountInput discount={{ mode: 'percent', value: 0 }} onChange={vi.fn()} label="Custom" />);

    expect(screen.getByRole('textbox', { name: 'Custom' })).toBeInTheDocument();
  });
});
