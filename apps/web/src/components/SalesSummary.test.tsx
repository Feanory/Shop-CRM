import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { render } from '../test/render';
import { averageReceipt, SalesSummary } from './SalesSummary';

const summary = { from: '', to: '', revenue: '1500.5', returns: '0.00', receipts: 12, topProducts: [] };

describe('SalesSummary', () => {
  it('shows revenue, receipt count, average receipt and markup as cards', () => {
    render(<SalesSummary summary={summary} averageMarkup="68,4 %" />);

    expect(screen.getByLabelText('Виручка')).toHaveTextContent(/1\s500,50 грн/);
    expect(screen.getByLabelText('Чеків')).toHaveTextContent('12');
    expect(screen.getByLabelText('Середній чек')).toHaveTextContent(/125,04 грн/);
    expect(screen.getByLabelText('Середня накрутка')).toHaveTextContent('68,4 %');
  });
});

describe('averageReceipt', () => {
  it('is 0 without receipts', () => {
    expect(averageReceipt({ ...summary, revenue: '0', receipts: 0 })).toBe(0);
  });
});
