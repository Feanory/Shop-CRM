import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { StocktakeStartForm } from './StocktakeStartForm';

const renderForm = (language: 'en' | 'uk' = 'en') => {
  const onSubmit = vi.fn();
  render(<StocktakeStartForm brands={['Lavanda', 'Roza']} categories={['Мило']} onSubmit={onSubmit} />, { language });
  return onSubmit;
};

describe('StocktakeStartForm', () => {
  it('explains the steps and starts a whole-store stocktake by default', async () => {
    const onSubmit = renderForm();

    expect(screen.getByText('How it works')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Start a stocktake' }));

    expect(onSubmit).toHaveBeenCalledWith({ scope: 'ALL', scopeValue: null, note: null });
  });

  it('needs a brand for a brand stocktake', async () => {
    const onSubmit = renderForm();

    await userEvent.click(screen.getByLabelText('One brand'));
    await userEvent.click(screen.getByRole('button', { name: 'Start a stocktake' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Choose a brand')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('combobox', { name: 'Brand' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Roza' }));
    await userEvent.type(screen.getByLabelText('Comment'), ' Вітрина ');
    await userEvent.click(screen.getByRole('button', { name: 'Start a stocktake' }));

    expect(onSubmit).toHaveBeenCalledWith({ scope: 'BRAND', scopeValue: 'Roza', note: 'Вітрина' });
  });

  it('needs a category for a category stocktake', async () => {
    const onSubmit = renderForm();

    await userEvent.click(screen.getByLabelText('One category'));
    await userEvent.click(screen.getByRole('button', { name: 'Start a stocktake' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Choose a category')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('combobox', { name: 'Category' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Мило' }));
    await userEvent.click(screen.getByRole('button', { name: 'Start a stocktake' }));

    expect(onSubmit).toHaveBeenCalledWith({ scope: 'CATEGORY', scopeValue: 'Мило', note: null });
  });

  it('a custom stocktake needs nothing else', async () => {
    const onSubmit = renderForm();

    await userEvent.click(screen.getByLabelText('Chosen products'));
    await userEvent.click(screen.getByRole('button', { name: 'Start a stocktake' }));

    expect(onSubmit).toHaveBeenCalledWith({ scope: 'CUSTOM', scopeValue: null, note: null });
  });

  it('shows the steps, the choices and the comment field in English', () => {
    renderForm();

    expect(screen.getByText('Scan the products on the shelves: each scan adds 1 pc.')).toBeInTheDocument();
    expect(
      screen.getByText('Check the differences: what is missing and what is more than in the system.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Post the stocktake: stock in the system becomes what you counted.')).toBeInTheDocument();
    expect(
      screen.getByText(
        'You can keep selling during a stocktake: sales made after a product was counted are taken into account automatically.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('What do we count?')).toBeInTheDocument();
    expect(screen.getByLabelText('Whole store')).toBeInTheDocument();
    expect(
      screen.getByText('A list of all products. What you do not find can be written off at the end.'),
    ).toBeInTheDocument();
    expect(screen.getByText("A list of the chosen brand's products.")).toBeInTheDocument();
    expect(screen.getByText("A list of the chosen category's products.")).toBeInTheDocument();
    expect(screen.getByText('An empty list: only the products you scan will change.')).toBeInTheDocument();
    expect(screen.getByLabelText('Comment')).toHaveAttribute('placeholder', 'For example: the shelf by the till');
  });

  it('renders the form in Ukrainian', async () => {
    const onSubmit = renderForm('uk');

    expect(screen.getByText('Як це працює')).toBeInTheDocument();
    expect(screen.getByText('Скануйте товари на полицях: кожне сканування додає 1 шт.')).toBeInTheDocument();
    expect(
      screen.getByText('Перевірте розбіжності: чого не вистачає, а чого більше, ніж у програмі.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Проведіть ревізію: залишки в програмі стануть такими, як ви порахували.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Продавати можна й під час ревізії: продажі після підрахунку товару враховуються автоматично.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Що рахуємо?')).toBeInTheDocument();
    expect(screen.getByLabelText('Весь магазин')).toBeInTheDocument();
    expect(screen.getByLabelText('Один бренд')).toBeInTheDocument();
    expect(screen.getByLabelText('Одна категорія')).toBeInTheDocument();
    expect(screen.getByLabelText('Довільні товари')).toBeInTheDocument();
    expect(screen.getByText('Список усіх товарів. Те, що не знайдете, в кінці можна списати.')).toBeInTheDocument();
    expect(screen.getByText('Список товарів вибраного бренду.')).toBeInTheDocument();
    expect(screen.getByText('Список товарів вибраної категорії.')).toBeInTheDocument();
    expect(screen.getByText('Порожній список: зміняться лише ті товари, які ви відскануєте.')).toBeInTheDocument();
    expect(screen.getByLabelText('Коментар')).toHaveAttribute('placeholder', 'Наприклад: вітрина біля каси');

    await userEvent.click(screen.getByLabelText('Один бренд'));
    expect(screen.getByRole('combobox', { name: 'Бренд' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Почати ревізію' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Виберіть бренд')).toBeInTheDocument();

    await userEvent.click(screen.getByLabelText('Одна категорія'));
    await userEvent.click(screen.getByRole('button', { name: 'Почати ревізію' }));
    expect(screen.getByText('Виберіть категорію')).toBeInTheDocument();
  });

  it('a shown error follows a language switch', async () => {
    const { i18n } = await import('../i18n');
    renderForm();

    await userEvent.click(screen.getByLabelText('One brand'));
    await userEvent.click(screen.getByRole('button', { name: 'Start a stocktake' }));
    expect(screen.getByText('Choose a brand')).toBeInTheDocument();

    await act(() => i18n.changeLanguage('uk'));

    expect(await screen.findByText('Виберіть бренд')).toBeInTheDocument();
    expect(screen.queryByText('Choose a brand')).not.toBeInTheDocument();
  });
});
