import { Paper, SimpleGrid, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../hooks/useFormat';
import type { Summary } from '../types/reports';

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
  <Paper withBorder p={{ base: 'sm', sm: 'md' }} radius="md" aria-label={label}>
    <Text size="sm" c="dimmed" fw={500}>
      {label}
    </Text>
    <Text fz={{ base: 'lg', sm: 'xl' }} fw={700}>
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
export const SalesSummary = ({ summary, averageMarkup, showCost = true }: SalesSummaryProps) => {
  const { t } = useTranslation();
  const { formatMoney } = useFormat();

  return (
    <SimpleGrid cols={{ base: 2, md: 3, lg: 5 }} spacing={{ base: 'sm', sm: 'md' }}>
      <StatCard label={t('reports.revenue')} value={formatMoney(summary.revenue)} />
      <StatCard label={t('reports.returns')} value={formatMoney(summary.returns)} />
      <StatCard label={t('reports.receipts')} value={String(summary.receipts)} />
      <StatCard label={t('reports.averageReceipt')} value={formatMoney(averageReceipt(summary))} />
      {showCost && <StatCard label={t('reports.averageMarkup')} value={averageMarkup} />}
    </SimpleGrid>
  );
};
