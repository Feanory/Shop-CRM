import { Paper, SimpleGrid, Text } from '@mantine/core';
import type { Summary } from '../types/reports';
import { formatMoney } from '../utils/money';

interface SalesSummaryProps {
  summary: Summary;
  /** Formatted average markup of the period, e.g. "68,4 %". */
  averageMarkup: string;
  /** Show the markup card (owner only). Default true. */
  showCost?: boolean;
}

interface StatCardProps {
  label: string;
  value: string;
}

export const StatCard = ({ label, value }: StatCardProps) => (
  <Paper withBorder p="md" radius="md" aria-label={label}>
    <Text size="xs" c="dimmed" tt="uppercase" fw={700}>
      {label}
    </Text>
    <Text size="xl" fw={700}>
      {value}
    </Text>
  </Paper>
);

/** Average receipt for display; 0 when there were no receipts. */
export const averageReceipt = (summary: Summary): number => {
  if (summary.receipts === 0) {
    return 0;
  }
  return (Number(summary.revenue) + Number(summary.returns)) / summary.receipts;
};

/** Key sales numbers of the period as cards. */
export const SalesSummary = ({ summary, averageMarkup, showCost = true }: SalesSummaryProps) => (
  <SimpleGrid cols={{ base: 1, sm: 2, md: 3, lg: 5 }}>
    <StatCard label="Виручка" value={formatMoney(summary.revenue)} />
    <StatCard label="Повернення" value={formatMoney(summary.returns)} />
    <StatCard label="Чеків" value={String(summary.receipts)} />
    <StatCard label="Середній чек" value={formatMoney(averageReceipt(summary))} />
    {showCost && <StatCard label="Середня накрутка" value={averageMarkup} />}
  </SimpleGrid>
);
