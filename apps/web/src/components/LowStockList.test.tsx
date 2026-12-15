import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { render } from '../test/render';
import { LowStockList } from './LowStockList';

describe('LowStockList', () => {
  it('shows stock and minimum for each product', () => {
    render(<LowStockList items={[{ id: 1, name: 'Мило', stock: 1, minStock: 3 }]} />);

    expect(screen.getByRole('row')).toHaveTextContent('Мило1 (min. 3)');
  });

  it('Ukrainian text keeps "мін."', () => {
    render(<LowStockList items={[{ id: 1, name: 'Мило', stock: 1, minStock: 3 }]} />, { language: 'uk' });

    expect(screen.getByRole('row')).toHaveTextContent('Мило1 (мін. 3)');
  });

  it('says so when nothing runs out', () => {
    render(<LowStockList items={[]} />);

    expect(screen.getByText('Everything is in stock')).toBeInTheDocument();
  });

  it('says so in Ukrainian when nothing runs out', () => {
    render(<LowStockList items={[]} />, { language: 'uk' });

    expect(screen.getByText('Усього достатньо')).toBeInTheDocument();
  });
});
