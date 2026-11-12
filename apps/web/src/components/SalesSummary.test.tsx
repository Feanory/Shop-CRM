import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SalesSummary } from './SalesSummary';

describe('SalesSummary', () => {
  it('shows revenue and receipt count', () => {
    const summary = { from: '', to: '', revenue: '1500.5', receipts: 12, topProducts: [] };
    render(<SalesSummary summary={summary} />);

    expect(screen.getByText(/Виручка/)).toHaveTextContent(/1\s500,50\s₴/);
    expect(screen.getByText(/Чеків/)).toHaveTextContent('12');
  });
});
