import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeProduct } from '../test/fixtures';
import { render } from '../test/render';
import type { CartLine } from '../types/cart';
import { LineDiscountButton } from './LineDiscountButton';

const soap = makeProduct({ id: 1, name: 'Мило', retailPrice: '50.00' });

const renderButton = (line: CartLine) => {
  const onChange = vi.fn();
  render(<LineDiscountButton line={line} onChange={onChange} />);
  return onChange;
};

describe('LineDiscountButton', () => {
  it('shows no label without a discount', () => {
    renderButton({ product: soap, quantity: 1 });

    expect(screen.queryByText(/^−/)).not.toBeInTheDocument();
  });

  it('shows the discount next to the button', () => {
    renderButton({ product: soap, quantity: 1, discount: { mode: 'amount', value: 5 } });

    expect(screen.getByText('−5.00 UAH')).toBeInTheDocument();
  });

  it('opens the input and reports changes', async () => {
    const onChange = renderButton({ product: soap, quantity: 1 });

    await userEvent.click(screen.getByRole('button', { name: 'Discount on Мило' }));
    await userEvent.click(screen.getByText('UAH'));

    expect(onChange).toHaveBeenCalledWith({ mode: 'amount', value: 0 });
  });

  it('shows an error when the discount is bigger than the line sum', async () => {
    renderButton({ product: soap, quantity: 1, discount: { mode: 'amount', value: 60 } });

    await userEvent.click(screen.getByRole('button', { name: 'Discount on Мило' }));

    expect(screen.getByText('The discount is larger than the sum')).toBeInTheDocument();
  });

  it('AC-3: shows the discount in hryvnias as "−5,00 грн" in Ukrainian', () => {
    render(
      <LineDiscountButton
        line={{ product: soap, quantity: 1, discount: { mode: 'amount', value: 5 } }}
        onChange={vi.fn()}
      />,
      { language: 'uk' },
    );

    expect(screen.getByText('−5,00 грн')).toBeInTheDocument();
  });

  it('AC-3: names the button and the input in Ukrainian', async () => {
    render(<LineDiscountButton line={{ product: soap, quantity: 1 }} onChange={vi.fn()} />, { language: 'uk' });

    await userEvent.click(screen.getByRole('button', { name: 'Знижка на Мило' }));

    expect(screen.getByRole('textbox', { name: 'Знижка на товар' })).toBeInTheDocument();
  });

  it('AC-3: keeps a product name with template syntax literal', () => {
    const odd = makeProduct({ id: 2, name: 'A {{count}} $t(common.save) &', retailPrice: '50.00' });
    render(<LineDiscountButton line={{ product: odd, quantity: 1 }} onChange={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Discount on A {{count}} $t(common.save) &' })).toBeInTheDocument();
  });
});
