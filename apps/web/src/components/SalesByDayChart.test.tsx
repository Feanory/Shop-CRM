import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { render } from '../test/render';
import { SalesByDayChart } from './SalesByDayChart';

describe('SalesByDayChart', () => {
  it('says so when there were no sales', () => {
    render(<SalesByDayChart days={[]} />);

    expect(screen.getByText('За цей період продажів не було')).toBeInTheDocument();
  });

  it('renders the chart when there is data', () => {
    render(<SalesByDayChart days={[{ day: '2026-11-13', receipts: 2, discount: '0.00', revenue: '980.00', cost: '600.00', profit: '380.00' }]} />);

    expect(screen.getByLabelText('Виручка по днях')).toBeInTheDocument();
  });
});
