import { Paper, SimpleGrid, Text } from '@mantine/core';
import type { Summary } from '../types/reports';
import { formatMoney } from '../utils/money';

interface SalesSummaryProps {
  summary: Summary;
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
  return Number(summary.revenue) / summary.receipts;
};

/** Key sales numbers of the period as cards. */
export const SalesSummary = ({ summary }: SalesSummaryProps) => (
  <SimpleGrid cols={{ base: 1, sm: 3 }}>
    <StatCard label="Виручка" value={formatMoney(summary.revenue)} />
    <StatCard label="Чеків" value={String(summary.receipts)} />
    <StatCard label="Середній чек" value={formatMoney(averageReceipt(summary))} />
  </SimpleGrid>
);
