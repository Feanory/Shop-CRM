import { BarChart } from '@mantine/charts';
import { Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../hooks/useFormat';
import type { DailySales } from '../types/reports';

interface SalesByDayChartProps {
  days: DailySales[];
  /** Show the profit series (owner only). Default true. */
  showCost?: boolean;
}

/** Revenue and gross profit per day as bars. Days without sales are not in the data. */
export const SalesByDayChart = ({ days, showCost = true }: SalesByDayChartProps) => {
  const { t } = useTranslation();
  const { formatDay, formatMoney } = useFormat();

  if (days.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl">
        {t('reports.noSales')}
      </Text>
    );
  }

  const data = days.map((day) => ({
    day: formatDay(day.day),
    revenue: Number(day.revenue ?? 0),
    profit: Number(day.profit ?? 0),
    receipts: day.receipts,
  }));

  const series = [{ name: 'revenue', label: t('reports.revenue'), color: 'grape.6' }];
  if (showCost) {
    series.push({ name: 'profit', label: t('reports.profit'), color: 'teal.6' });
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
      aria-label={t('reports.revenueByDay')}
    />
  );
};
