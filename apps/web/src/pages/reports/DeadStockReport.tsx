import { Group, LoadingOverlay, Paper, SegmentedControl, Stack, Text, Title } from '@mantine/core';
import type { TFunction } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getDeadStock } from '../../api/reports';
import { ReportTable, sumBy, type ReportColumn } from '../../components/ReportTable';
import { useFormat } from '../../hooks/useFormat';
import { useLoad } from '../../hooks/useLoad';
import type { DeadStockRow } from '../../types/reports';

type Format = ReturnType<typeof useFormat>;

const DAY_VALUES = [30, 60, 90, 180];

const deadStockColumns = (t: TFunction, format: Format): ReportColumn<DeadStockRow>[] => [
  {
    label: t('reports.sku'),
    render: (row) => (
      <Text span ff="monospace">
        {row.sku}
      </Text>
    ),
    total: () => t('reports.total'),
  },
  { label: t('reports.name'), render: (row) => row.name },
  { label: t('reports.brand'), render: (row) => row.brand },
  {
    label: t('reports.stock'),
    alignRight: true,
    render: (row) => row.stock,
    total: (rows) => sumBy(rows, (row) => row.stock),
  },
  {
    label: t('reports.frozen'),
    alignRight: true,
    render: (row) => format.formatMoney(row.costValue ?? 0),
    total: (rows) => format.formatMoney(sumBy(rows, (row) => row.costValue)),
  },
  {
    label: t('reports.lastSale'),
    render: (row) => (row.lastSaleAt ? format.formatDateTime(row.lastSaleAt) : t('reports.never')),
  },
];

/** Dead stock: products in stock without sales for N days, most money frozen first. */
export const DeadStockReport = () => {
  const { t } = useTranslation();
  const format = useFormat();
  const [days, setDays] = useState('60');
  const report = useLoad(() => getDeadStock(Number(days)), [days]);

  const dayOptions = DAY_VALUES.map((value) => ({ value: String(value), label: format.daysText(value) }));

  return (
    <Paper withBorder p="md" radius="md" pos="relative">
      <LoadingOverlay visible={report.loading} />
      <Stack>
        <Group justify="space-between">
          <Title order={4}>{t('reports.noSalesFor')}</Title>
          <SegmentedControl aria-label={t('reports.noSalesFor')} data={dayOptions} value={days} onChange={setDays} />
        </Group>
        <Text c="dimmed" size="sm">
          {t('reports.deadHint')}
        </Text>
        <ReportTable
          rows={report.data ?? []}
          columns={deadStockColumns(t, format)}
          rowKey={(row) => row.id}
          emptyText={t('reports.deadEmpty')}
        />
      </Stack>
    </Paper>
  );
};
