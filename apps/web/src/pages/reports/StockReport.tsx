import { Grid, Group, LoadingOverlay, Paper, SegmentedControl, SimpleGrid, Stack, Title } from '@mantine/core';
import { useState } from 'react';
import { getLowStock, getStockValue } from '../../api/reports';
import { LowStockList } from '../../components/LowStockList';
import { ReportTable, sumBy, type ReportColumn } from '../../components/ReportTable';
import { StatCard } from '../../components/SalesSummary';
import { useLanguage } from '../../hooks/useLanguage';
import { useLoad } from '../../hooks/useLoad';
import type { ReportGroup, StockValueRow } from '../../types/reports';
import { formatMarkup } from '../../utils/markup';
import { formatMoney } from '../../utils/money';
import { reportGroupOptions } from '../../utils/reportGroups';

const columns: ReportColumn<StockValueRow>[] = [
  { label: 'Група', render: (row) => row.group, total: () => 'Разом' },
  {
    label: 'Позицій',
    alignRight: true,
    render: (row) => row.products,
    total: (rows) => sumBy(rows, (row) => row.products),
  },
  {
    label: 'Штук',
    alignRight: true,
    render: (row) => row.units,
    total: (rows) => sumBy(rows, (row) => row.units),
  },
  {
    label: 'За собівартістю',
    alignRight: true,
    render: (row) => formatMoney(row.costValue ?? 0),
    total: (rows) => formatMoney(sumBy(rows, (row) => row.costValue)),
  },
  {
    label: 'За роздрібом',
    alignRight: true,
    render: (row) => formatMoney(row.retailValue ?? 0),
    total: (rows) => formatMoney(sumBy(rows, (row) => row.retailValue)),
  },
  {
    label: 'Накрутка',
    alignRight: true,
    render: (row) => formatMarkup(row.retailValue, row.costValue),
    total: (rows) =>
      formatMarkup(
        sumBy(rows, (row) => row.retailValue),
        sumBy(rows, (row) => row.costValue),
      ),
  },
];

/** What is on the shelf: totals, value by brand/category and what is running out. */
export const StockReport = () => {
  const { language } = useLanguage();
  const [groupBy, setGroupBy] = useState<ReportGroup>('brand');
  const stock = useLoad(() => getStockValue(groupBy), [groupBy]);
  const lowStock = useLoad(getLowStock, []);

  const rows = stock.data ?? [];
  const costValue = sumBy(rows, (row) => row.costValue);
  const retailValue = sumBy(rows, (row) => row.retailValue);

  return (
    <Stack>
      <SimpleGrid cols={{ base: 1, sm: 2, md: 3, lg: 5 }}>
        <StatCard label="Штук на складі" value={String(sumBy(rows, (row) => row.units))} />
        <StatCard label="Склад за собівартістю" value={formatMoney(costValue)} />
        <StatCard label="Склад за роздрібом" value={formatMoney(retailValue)} />
        <StatCard label="Потенційний прибуток" value={formatMoney(retailValue - costValue)} />
        <StatCard label="Середня накрутка" value={formatMarkup(retailValue, costValue)} />
      </SimpleGrid>

      <Grid>
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <Paper withBorder p="md" radius="md" pos="relative" h="100%">
            <LoadingOverlay visible={stock.loading} />
            <Group justify="space-between" mb="sm">
              <Title order={4}>Вартість складу</Title>
              <SegmentedControl
                aria-label="Групування складу"
                data={reportGroupOptions(language)}
                value={groupBy}
                onChange={(value) => setGroupBy(value as ReportGroup)}
              />
            </Group>
            <ReportTable rows={rows} columns={columns} rowKey={(row) => row.group} emptyText="Склад порожній" />
          </Paper>
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Paper withBorder p="md" radius="md" pos="relative" h="100%">
            <LoadingOverlay visible={lowStock.loading} />
            <Title order={4} mb="sm">
              Закінчується
            </Title>
            <LowStockList items={lowStock.data ?? []} />
          </Paper>
        </Grid.Col>
      </Grid>
    </Stack>
  );
};
