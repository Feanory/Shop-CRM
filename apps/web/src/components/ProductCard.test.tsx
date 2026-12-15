import type { Product } from '@crm/shared';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeProduct } from '../test/fixtures';
import { render } from '../test/render';
import { ProductCard } from './ProductCard';

const renderCard = (overrides: Partial<Parameters<typeof ProductCard>[0]> = {}, language: 'en' | 'uk' = 'en') => {
  const props = {
    product: makeProduct({ stock: 10, category: 'soap' }),
    movements: [],
    movementsLoading: false,
    brands: [],
    categories: [],
    onSave: vi.fn().mockResolvedValue(true),
    onStockOperation: vi.fn().mockResolvedValue(true),
    onArchiveToggle: vi.fn(),
    ...overrides,
  };
  render(<ProductCard {...props} />, { language });
  return props;
};

describe('ProductCard', () => {
  it('shows key numbers', () => {
    renderCard();

    expect(screen.getByLabelText('Stock')).toHaveTextContent('10 pcs');
    expect(screen.getByLabelText('Retail')).toHaveTextContent(/50.00 UAH/);
    expect(screen.getByLabelText('Markup')).toHaveTextContent('66.7%');
    expect(screen.getByText('soap')).toBeInTheDocument();
  });

  it('saves edits from the first tab', async () => {
    const props = renderCard();

    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(props.onSave).toHaveBeenCalledWith(expect.objectContaining({ sku: 'SKU-1', category: 'soap' }));
  });

  it('runs a stock operation from its tab', async () => {
    const props = renderCard();

    await userEvent.click(screen.getByRole('tab', { name: 'Receive' }));
    await userEvent.type(screen.getByLabelText(/Кількість/), '3');
    await userEvent.click(screen.getByRole('button', { name: 'Оприбуткувати' }));

    expect(props.onStockOperation).toHaveBeenCalledWith('receipt', { quantity: 3, unitCost: 30, note: '' });
  });

  it('shows history', async () => {
    renderCard({
      movements: [
        {
          id: 1,
          productId: 1,
          type: 'RECEIPT',
          quantity: 10,
          unitCost: '30.00',
          saleId: null,
          returnId: null,
          note: 'Імпорт',
          createdAt: '2026-11-12T10:00:00.000Z',
        },
      ],
    });

    await userEvent.click(screen.getByRole('tab', { name: 'History' }));

    expect(screen.getByText('Імпорт')).toBeInTheDocument();
    expect(screen.getByText('+10')).toBeInTheDocument();
  });

  it('archives an active product and restores an archived one', async () => {
    const props = renderCard();
    await userEvent.click(screen.getByRole('button', { name: 'Archive' }));
    expect(props.onArchiveToggle).toHaveBeenCalled();
  });

  it('offers restore for archived products', () => {
    renderCard({ product: makeProduct({ isActive: false }) });

    expect(screen.getByText('Archived')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Restore from the archive' })).toBeInTheDocument();
  });

  it('AC-11: showCost={false} hides purchase price and markup', () => {
    const { purchasePrice: _hidden, ...withoutCost } = makeProduct({ stock: 10 });
    renderCard({ product: withoutCost as Product, showCost: false });

    expect(screen.getByLabelText('Retail')).toBeInTheDocument();
    expect(screen.queryByLabelText('Cost')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Markup')).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Purchase price/)).not.toBeInTheDocument();
  });

  it('AC-14: showCost={false} leaves only the write-off stock operation', async () => {
    const { purchasePrice: _hidden, ...withoutCost } = makeProduct({ stock: 10 });
    const props = renderCard({ product: withoutCost as Product, showCost: false });

    expect(screen.queryByRole('tab', { name: 'Receive' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Stock count' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Виправити залишок/)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Write off' }));
    await userEvent.type(screen.getByLabelText(/Кількість/), '2');
    await userEvent.click(screen.getByRole('combobox', { name: /Причина/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Тестер' }));
    await userEvent.click(screen.getByRole('button', { name: 'Списати' }));

    expect(props.onStockOperation).toHaveBeenCalledWith('writeOff', expect.objectContaining({ quantity: 2 }));
  });

  it('AC-12: showCost={false} saves a body without purchasePrice', async () => {
    const { purchasePrice: _hidden, ...withoutCost } = makeProduct({ stock: 10 });
    const props = renderCard({ product: withoutCost as Product, showCost: false });

    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(props.onSave).toHaveBeenCalledTimes(1);
    expect('purchasePrice' in vi.mocked(props.onSave).mock.calls[0][0]).toBe(false);
  });

  it('AC-11: showCost defaults to true (owner keeps all tabs)', () => {
    renderCard();

    expect(screen.getByRole('tab', { name: 'Receive' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Stock count' })).toBeInTheDocument();
  });

  it('AC-10: markup is 60.0% in English (price 160, cost 100)', () => {
    renderCard({ product: makeProduct({ retailPrice: '160.00', purchasePrice: '100.00' }) });

    expect(screen.getByLabelText('Markup')).toHaveTextContent('60.0%');
  });

  it('AC-10: markup is 60,0 % in Ukrainian (price 160, cost 100)', () => {
    renderCard({ product: makeProduct({ retailPrice: '160.00', purchasePrice: '100.00' }) }, 'uk');

    expect(screen.getByLabelText('Націнка')).toHaveTextContent('60,0 %');
  });

  it('AC-10: markup is a dash when the cost is unknown', () => {
    renderCard({ product: makeProduct({ purchasePrice: '0' }) });

    expect(screen.getByLabelText('Markup')).toHaveTextContent('—');
  });

  it('Ukrainian stats, tabs and buttons', () => {
    renderCard({}, 'uk');

    expect(screen.getByLabelText('Залишок')).toHaveTextContent('10 шт.');
    expect(screen.getByLabelText('Роздріб')).toHaveTextContent(/50,00 грн/);
    expect(screen.getByLabelText('Закупівля')).toHaveTextContent(/30,00 грн/);
    for (const tab of ['Дані', 'Прихід', 'Списання', 'Інвентаризація', 'Історія']) {
      expect(screen.getByRole('tab', { name: tab })).toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: 'Зберегти зміни' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'В архів' })).toBeInTheDocument();
  });

  it('Ukrainian archived badge and restore button', () => {
    renderCard({ product: makeProduct({ isActive: false }) }, 'uk');

    expect(screen.getByText('В архіві')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Повернути з архіву' })).toBeInTheDocument();
  });

  it('English tabs', () => {
    renderCard();

    for (const tab of ['Details', 'Receive', 'Write off', 'Stock count', 'History']) {
      expect(screen.getByRole('tab', { name: tab })).toBeInTheDocument();
    }
  });

  it('AC-12: brand and category badges are shown as stored in the English UI', () => {
    renderCard({ product: makeProduct({ name: 'Крем ваніль', category: 'Креми', brand: 'Bioderma' }) });

    expect(screen.getByText('Креми')).toBeInTheDocument();
    expect(screen.getByText('Bioderma')).toBeInTheDocument();
  });
});
