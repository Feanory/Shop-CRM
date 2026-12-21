import { Grid, Group, LoadingOverlay, Paper, SegmentedControl, SimpleGrid, Stack, Title } from '@mantine/core';
import type { TFunction } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getLowStock, getStockValue } from '../../api/reports';
import { LowStockList } from '../../components/LowStockList';
import { ReportTable, sumBy, type ReportColumn } from '../../components/ReportTable';
import { StatCard } from '../../components/SalesSummary';
import { useFormat } from '../../hooks/useFormat';
import { useLanguage } from '../../hooks/useLanguage';
import { useLoad } from '../../hooks/useLoad';
import type { ReportGroup, StockValueRow } from '../../types/reports';
import { reportGroupOptions } from '../../utils/reportGroups';

type Format = ReturnType<typeof useFormat>;

const stockColumns = (t: TFunction, format: Format): ReportColumn<StockValueRow>[] => [
  { label: t('reports.group'), render: (row) => row.group, total: () => t('reports.total') },
  {
    label: t('reports.products'),
    alignRight: true,
    render: (row) => row.products,
    total: (rows) => sumBy(rows, (row) => row.products),
  },
  {
    label: t('reports.units'),
    alignRight: true,
    render: (row) => row.units,
    total: (rows) => sumBy(rows, (row) => row.units),
  },
  {
    label: t('reports.atCost'),
    alignRight: true,
    render: (row) => format.formatMoney(row.costValue ?? 0),
    total: (rows) => format.formatMoney(sumBy(rows, (row) => row.costValue)),
  },
  {
    label: t('reports.atRetail'),
    alignRight: true,
    render: (row) => format.formatMoney(row.retailValue ?? 0),
    total: (rows) => format.formatMoney(sumBy(rows, (row) => row.retailValue)),
  },
  {
    label: t('reports.markup'),
    alignRight: true,
    render: (row) => format.formatMarkup(row.retailValue, row.costValue),
    total: (rows) =>
      format.formatMarkup(
        sumBy(rows, (row) => row.retailValue),
        sumBy(rows, (row) => row.costValue),
      ),
  },
];

/** What is on the shelf: totals, value by brand/category and what is running out. */
export const StockReport = () => {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const format = useFormat();
  const [groupBy, setGroupBy] = useState<ReportGroup>('brand');
  const stock = useLoad(() => getStockValue(groupBy), [groupBy]);
  const lowStock = useLoad(getLowStock, []);

  const rows = stock.data ?? [];
  const costValue = sumBy(rows, (row) => row.costValue);
  const retailValue = sumBy(rows, (row) => row.retailValue);

  return (
    <Stack>
      <SimpleGrid cols={{ base: 2, md: 3, lg: 5 }} spacing={{ base: 'sm', sm: 'md' }}>
        <StatCard label={t('reports.unitsInStock')} value={String(sumBy(rows, (row) => row.units))} />
        <StatCard label={t('reports.stockAtCost')} value={format.formatMoney(costValue)} />
        <StatCard label={t('reports.stockAtRetail')} value={format.formatMoney(retailValue)} />
        <StatCard label={t('reports.potentialProfit')} value={format.formatMoney(retailValue - costValue)} />
        <StatCard label={t('reports.averageMarkup')} value={format.formatMarkup(retailValue, costValue)} />
      </SimpleGrid>

      <Grid>
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <Paper withBorder p="md" radius="md" pos="relative" h="100%">
            <LoadingOverlay visible={stock.loading} />
            <Group justify="space-between" mb="sm">
              <Title order={4}>{t('reports.stockValue')}</Title>
              <SegmentedControl
                aria-label={t('reports.groupStockBy')}
                data={reportGroupOptions(language)}
                value={groupBy}
                onChange={(value) => setGroupBy(value as ReportGroup)}
              />
            </Group>
            <ReportTable
              rows={rows}
              columns={stockColumns(t, format)}
              rowKey={(row) => row.group}
              emptyText={t('reports.stockEmpty')}
            />
          </Paper>
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Paper withBorder p="md" radius="md" pos="relative" h="100%">
            <LoadingOverlay visible={lowStock.loading} />
            <Title order={4} mb="sm">
              {t('reports.runningOut')}
            </Title>
            <LowStockList items={lowStock.data ?? []} />
          </Paper>
        </Grid.Col>
      </Grid>
    </Stack>
  );
};
