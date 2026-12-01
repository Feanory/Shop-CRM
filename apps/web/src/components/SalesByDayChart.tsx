import { BarChart } from '@mantine/charts';
import { Text } from '@mantine/core';
import type { DailySales } from '../types/reports';
import { formatDay } from '../utils/date';
import { formatMoney } from '../utils/money';

interface SalesByDayChartProps {
  days: DailySales[];
  /** Show the profit series (owner only). Default true. */
  showCost?: boolean;
}

/** Revenue and gross profit per day as bars. Days without sales are not in the data. */
export const SalesByDayChart = ({ days, showCost = true }: SalesByDayChartProps) => {
  if (days.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl">
        За цей період продажів не було
      </Text>
    );
  }

  const data = days.map((day) => ({
    day: formatDay(day.day),
    revenue: Number(day.revenue ?? 0),
    profit: Number(day.profit ?? 0),
    receipts: day.receipts,
  }));

  const series = [{ name: 'revenue', label: 'Виручка', color: 'grape.6' }];
  if (showCost) {
    series.push({ name: 'profit', label: 'Прибуток', color: 'teal.6' });
  }

  return (
    <BarChart
      h={260}
      data={data}
      dataKey="day"
      series={series}
      withLegend
      valueFormatter={(value) => formatMoney(value)}
      tickLine="y"
      gridAxis="y"
      aria-label="Виручка по днях"
    />
  );
};
