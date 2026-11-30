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
});
