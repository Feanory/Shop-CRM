import type { Product } from '@crm/shared';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeProduct } from '../test/fixtures';
import { render } from '../test/render';
import { markupPercent, ProductCard } from './ProductCard';

const renderCard = (overrides: Partial<Parameters<typeof ProductCard>[0]> = {}) => {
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
  render(<ProductCard {...props} />);
  return props;
};

describe('markupPercent', () => {
  it('is the markup over the purchase price', () => {
    expect(markupPercent(makeProduct({ retailPrice: '300.00', purchasePrice: '150.00' }))).toBe('100 %');
    expect(markupPercent(makeProduct({ retailPrice: '50.00', purchasePrice: '30.00' }))).toBe('67 %');
  });

  it('shows a dash when the purchase price is unknown', () => {
    expect(markupPercent(makeProduct({ purchasePrice: '0' }))).toBe('—');
  });
});

describe('ProductCard', () => {
  it('shows key numbers', () => {
    renderCard();

    expect(screen.getByLabelText('Залишок')).toHaveTextContent('10 шт.');
    expect(screen.getByLabelText('Роздріб')).toHaveTextContent(/50,00 грн/);
    expect(screen.getByLabelText('Націнка')).toHaveTextContent('67 %');
    expect(screen.getByText('soap')).toBeInTheDocument();
  });

  it('saves edits from the first tab', async () => {
    const props = renderCard();

    await userEvent.click(screen.getByRole('button', { name: 'Зберегти зміни' }));

    expect(props.onSave).toHaveBeenCalledWith(expect.objectContaining({ sku: 'SKU-1', category: 'soap' }));
  });

  it('runs a stock operation from its tab', async () => {
    const props = renderCard();

    await userEvent.click(screen.getByRole('tab', { name: 'Прихід' }));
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

    await userEvent.click(screen.getByRole('tab', { name: 'Історія' }));

    expect(screen.getByText('Імпорт')).toBeInTheDocument();
    expect(screen.getByText('+10')).toBeInTheDocument();
  });

  it('archives an active product and restores an archived one', async () => {
    const props = renderCard();
    await userEvent.click(screen.getByRole('button', { name: 'В архів' }));
    expect(props.onArchiveToggle).toHaveBeenCalled();
  });

  it('offers restore for archived products', () => {
    renderCard({ product: makeProduct({ isActive: false }) });

    expect(screen.getByText('В архіві')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Повернути з архіву' })).toBeInTheDocument();
  });

  it('AC-11: showCost={false} hides purchase price and markup', () => {
    const { purchasePrice: _hidden, ...withoutCost } = makeProduct({ stock: 10 });
    renderCard({ product: withoutCost as Product, showCost: false });

    expect(screen.getByLabelText('Роздріб')).toBeInTheDocument();
    expect(screen.queryByLabelText('Закупівля')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Націнка')).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Закупівельна ціна/)).not.toBeInTheDocument();
  });

  it('AC-14: showCost={false} leaves only the write-off stock operation', async () => {
    const { purchasePrice: _hidden, ...withoutCost } = makeProduct({ stock: 10 });
    const props = renderCard({ product: withoutCost as Product, showCost: false });

    expect(screen.queryByRole('tab', { name: 'Прихід' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Інвентаризація' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Виправити залишок/)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Списання' }));
    await userEvent.type(screen.getByLabelText(/Кількість/), '2');
    await userEvent.click(screen.getByRole('combobox', { name: /Причина/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Тестер' }));
    await userEvent.click(screen.getByRole('button', { name: 'Списати' }));

    expect(props.onStockOperation).toHaveBeenCalledWith('writeOff', expect.objectContaining({ quantity: 2 }));
  });

  it('AC-12: showCost={false} saves a body without purchasePrice', async () => {
    const { purchasePrice: _hidden, ...withoutCost } = makeProduct({ stock: 10 });
    const props = renderCard({ product: withoutCost as Product, showCost: false });

    await userEvent.click(screen.getByRole('button', { name: 'Зберегти зміни' }));

    expect(props.onSave).toHaveBeenCalledTimes(1);
    expect('purchasePrice' in vi.mocked(props.onSave).mock.calls[0][0]).toBe(false);
  });

  it('AC-11: showCost defaults to true (owner keeps all tabs)', () => {
    renderCard();

    expect(screen.getByRole('tab', { name: 'Прихід' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Інвентаризація' })).toBeInTheDocument();
  });
});
