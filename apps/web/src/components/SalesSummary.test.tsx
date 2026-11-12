import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { render } from '../test/render';
import { SalesSummary } from './SalesSummary';

describe('SalesSummary', () => {
  it('shows revenue and receipt count as cards', () => {
    const summary = { from: '', to: '', revenue: '1500.5', receipts: 12, topProducts: [] };
    render(<SalesSummary summary={summary} />);

    expect(screen.getByLabelText('Виручка')).toHaveTextContent(/1\s500,50 грн/);
    expect(screen.getByLabelText('Чеків')).toHaveTextContent('12');
  });
});
