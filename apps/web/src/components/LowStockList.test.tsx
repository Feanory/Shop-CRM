import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LowStockList } from './LowStockList';

describe('LowStockList', () => {
  it('shows stock and minimum for each product', () => {
    render(<LowStockList items={[{ id: 1, name: 'Мило', stock: 1, minStock: 3 }]} />);

    expect(screen.getByRole('listitem')).toHaveTextContent('Мило: 1 (мін. 3)');
  });
});
