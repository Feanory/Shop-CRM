import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { SalesByDayChart } from './SalesByDayChart';

interface ChartProps {
  series: { name: string; label: string }[];
  data: { day: string }[];
  valueFormatter: (value: number) => string;
  'aria-label'?: string;
}

// Recharts has no size in jsdom, so the series are read from the props passed to BarChart.
vi.mock('@mantine/charts', () => ({
  BarChart: (props: ChartProps) => (
    <div
      aria-label={props['aria-label']}
      data-series={props.series.map((item) => item.name).join(',')}
      data-labels={props.series.map((item) => item.label).join(',')}
      data-days={props.data.map((item) => item.day).join(',')}
      data-formatted={props.valueFormatter(1234.5)}
    />
  ),
}));

describe('SalesByDayChart', () => {
  it('says so when there were no sales', () => {
    render(<SalesByDayChart days={[]} />);

    expect(screen.getByText('No sales in this period')).toBeInTheDocument();
  });

  it('renders the chart when there is data', () => {
    render(
      <SalesByDayChart
        days={[
          { day: '2026-11-13', receipts: 2, discount: '0.00', revenue: '980.00', cost: '600.00', profit: '380.00' },
        ]}
      />,
    );

    expect(screen.getByLabelText('Revenue by day')).toBeInTheDocument();
  });

  const sellerDays = [{ day: '2026-11-13', receipts: 2, discount: '0.00', revenue: '980.00' }];

  it('AC-15: draws revenue and profit series by default', () => {
    render(<SalesByDayChart days={sellerDays} />);

    expect(screen.getByLabelText('Revenue by day')).toHaveAttribute('data-series', 'revenue,profit');
  });

  it('AC-15: showCost={false} draws only the revenue series', () => {
    render(<SalesByDayChart days={sellerDays} showCost={false} />);

    expect(screen.getByLabelText('Revenue by day')).toHaveAttribute('data-series', 'revenue');
    expect(screen.getByLabelText('Revenue by day')).toHaveAttribute('data-labels', 'Revenue');
  });

  it('labels the series in English', () => {
    render(<SalesByDayChart days={sellerDays} />);

    expect(screen.getByLabelText('Revenue by day')).toHaveAttribute('data-labels', 'Revenue,Profit');
  });

  it('AC-9: labels the days as 15/12 in English and formats values in English', () => {
    render(
      <SalesByDayChart
        days={[
          { day: '2026-12-15', receipts: 1, discount: '0.00', revenue: '10.00', cost: '5.00', profit: '5.00' },
          { day: '2026-12-16', receipts: 1, discount: '0.00', revenue: '10.00', cost: '5.00', profit: '5.00' },
        ]}
      />,
    );

    const chart = screen.getByLabelText('Revenue by day');
    expect(chart).toHaveAttribute('data-days', '15/12,16/12');
    expect(chart).toHaveAttribute('data-formatted', '1,234.50 UAH');
  });

  it('AC-9: renders in Ukrainian with day labels 15.12', () => {
    render(
      <SalesByDayChart
        days={[{ day: '2026-12-15', receipts: 1, discount: '0.00', revenue: '10.00', cost: '5.00', profit: '5.00' }]}
      />,
      { language: 'uk' },
    );

    const chart = screen.getByLabelText('Виручка по днях');
    expect(chart).toHaveAttribute('data-days', '15.12');
    expect(chart).toHaveAttribute('data-labels', 'Виручка,Прибуток');
    expect(chart.getAttribute('data-formatted')).toMatch(/^1\s234,50 грн$/);
  });

  it('says there were no sales in Ukrainian', () => {
    render(<SalesByDayChart days={[]} />, { language: 'uk' });

    expect(screen.getByText('За цей період продажів не було')).toBeInTheDocument();
  });
});
