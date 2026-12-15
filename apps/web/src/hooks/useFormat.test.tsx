import { act, renderHook, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { i18n } from '../i18n';
import { render } from '../test/render';
import { useFormat } from './useFormat';

const Sample = () => {
  const format = useFormat();
  return (
    <div>
      <p data-testid="money">{format.formatMoney(1234.5)}</p>
      <p data-testid="amount">{format.formatAmount(1234.5)}</p>
      <p data-testid="markup">{format.formatMarkup(160, 100)}</p>
      <p data-testid="days">{format.daysText(2)}</p>
    </div>
  );
};

describe('useFormat', () => {
  it('AC-8: formats in English by default', () => {
    render(<Sample />);
    expect(screen.getByTestId('money')).toHaveTextContent('1,234.50 UAH');
    expect(screen.getByTestId('markup')).toHaveTextContent('60.0%');
    expect(screen.getByTestId('days')).toHaveTextContent('2 days');
  });

  it('AC-8: formats in Ukrainian when the language is Ukrainian', () => {
    render(<Sample />, { language: 'uk' });
    expect(screen.getByTestId('money').textContent).toMatch(/^1\s234,50 грн$/);
    expect(screen.getByTestId('markup')).toHaveTextContent('60,0 %');
    expect(screen.getByTestId('days')).toHaveTextContent('2 дні');
  });

  it('AC-8: re-renders with new output after the language changes, both ways', async () => {
    render(<Sample />);
    expect(screen.getByTestId('amount')).toHaveTextContent('1,234.50');

    await act(async () => {
      await i18n.changeLanguage('uk');
    });
    expect(screen.getByTestId('amount').textContent).toMatch(/^1\s234,50$/);
    expect(screen.getByTestId('days')).toHaveTextContent('2 дні');

    await act(async () => {
      await i18n.changeLanguage('en');
    });
    expect(screen.getByTestId('amount')).toHaveTextContent('1,234.50');
    expect(screen.getByTestId('days')).toHaveTextContent('2 days');
  });

  it('binds every formatter without a language parameter', () => {
    const { result } = renderHook(() => useFormat());
    const f = result.current;
    expect(f.formatAmount('1.5')).toBe('1.50');
    expect(f.formatMoney('1.5')).toBe('1.50 UAH');
    expect(f.formatDateTime(new Date(2026, 11, 15, 9, 5).toISOString())).toBe('15/12/2026, 09:05');
    expect(f.formatDay('2026-12-15')).toBe('15/12');
    expect(f.formatMarkup(160, 100)).toBe('60.0%');
    expect(f.formatDiscount({ mode: 'percent', value: 10 })).toBe('10%');
    expect(f.formatDiscountShare(1, 10)).toBe('10.0%');
    expect(f.daysText(5)).toBe('5 days');
    expect(f.orderListTitle({ days: 1, brand: null })).toBe('Stock for 1 day');
    expect(
      f.orderListText([{ productId: 1, sku: 'A', name: 'N', brand: null, stock: 0, sold: 0, order: 2, sum: null }]),
    ).toBe('N (A) — 2 pcs');
  });
});
