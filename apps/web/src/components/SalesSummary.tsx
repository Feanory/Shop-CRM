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

const StatCard = ({ label, value }: StatCardProps) => (
  <Paper withBorder p="md" radius="md" aria-label={label}>
    <Text size="xs" c="dimmed" tt="uppercase" fw={700}>
      {label}
    </Text>
    <Text size="xl" fw={700}>
      {value}
    </Text>
  </Paper>
);

/** Today's key numbers as cards. */
export const SalesSummary = ({ summary }: SalesSummaryProps) => (
  <SimpleGrid cols={{ base: 1, sm: 2 }}>
    <StatCard label="Виручка" value={formatMoney(summary.revenue)} />
    <StatCard label="Чеків" value={String(summary.receipts)} />
  </SimpleGrid>
);
