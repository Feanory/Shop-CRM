import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { StocktakeStartForm } from './StocktakeStartForm';

const renderForm = () => {
  const onSubmit = vi.fn();
  render(<StocktakeStartForm brands={['Lavanda', 'Roza']} categories={['Мило']} onSubmit={onSubmit} />);
  return onSubmit;
};

describe('StocktakeStartForm', () => {
  it('explains the steps and starts a whole-store stocktake by default', async () => {
    const onSubmit = renderForm();

    expect(screen.getByText('Як це працює')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Почати ревізію' }));

    expect(onSubmit).toHaveBeenCalledWith({ scope: 'ALL', scopeValue: null, note: null });
  });

  it('needs a brand for a brand stocktake', async () => {
    const onSubmit = renderForm();

    await userEvent.click(screen.getByLabelText('Один бренд'));
    await userEvent.click(screen.getByRole('button', { name: 'Почати ревізію' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Виберіть бренд')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('combobox', { name: 'Бренд' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Roza' }));
    await userEvent.type(screen.getByLabelText('Коментар'), ' Вітрина ');
    await userEvent.click(screen.getByRole('button', { name: 'Почати ревізію' }));

    expect(onSubmit).toHaveBeenCalledWith({ scope: 'BRAND', scopeValue: 'Roza', note: 'Вітрина' });
  });

  it('a custom stocktake needs nothing else', async () => {
    const onSubmit = renderForm();

    await userEvent.click(screen.getByLabelText('Довільні товари'));
    await userEvent.click(screen.getByRole('button', { name: 'Почати ревізію' }));

    expect(onSubmit).toHaveBeenCalledWith({ scope: 'CUSTOM', scopeValue: null, note: null });
  });
});
