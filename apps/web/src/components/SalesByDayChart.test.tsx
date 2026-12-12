import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { SalesByDayChart } from './SalesByDayChart';

// Recharts has no size in jsdom, so the series are read from the props passed to BarChart.
vi.mock('@mantine/charts', () => ({
  BarChart: (props: { series: { name: string }[]; 'aria-label'?: string }) => (
    <div aria-label={props['aria-label']} data-series={props.series.map((item) => item.name).join(',')} />
  ),
}));

describe('SalesByDayChart', () => {
  it('says so when there were no sales', () => {
    render(<SalesByDayChart days={[]} />);

    expect(screen.getByText('За цей період продажів не було')).toBeInTheDocument();
  });

  it('renders the chart when there is data', () => {
    render(
      <SalesByDayChart
        days={[
          { day: '2026-11-13', receipts: 2, discount: '0.00', revenue: '980.00', cost: '600.00', profit: '380.00' },
        ]}
      />,
    );

    expect(screen.getByLabelText('Виручка по днях')).toBeInTheDocument();
  });

  const sellerDays = [{ day: '2026-11-13', receipts: 2, discount: '0.00', revenue: '980.00' }];

  it('AC-15: draws revenue and profit series by default', () => {
    render(<SalesByDayChart days={sellerDays} />);

    expect(screen.getByLabelText('Виручка по днях')).toHaveAttribute('data-series', 'revenue,profit');
  });

  it('AC-15: showCost={false} draws only the revenue series', () => {
    render(<SalesByDayChart days={sellerDays} showCost={false} />);

    expect(screen.getByLabelText('Виручка по днях')).toHaveAttribute('data-series', 'revenue');
  });
});
