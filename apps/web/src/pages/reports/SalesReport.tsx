import {
  Grid,
  Group,
  LoadingOverlay,
  Paper,
  SegmentedControl,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { useState } from 'react';
import { getSalesByDay, getSalesByGroup, getSummary } from '../../api/reports';
import { PeriodPicker } from '../../components/PeriodPicker';
import { ReportTable, sumBy, type ReportColumn } from '../../components/ReportTable';
import { SalesByDayChart } from '../../components/SalesByDayChart';
import { SalesSummary } from '../../components/SalesSummary';
import { TopProductsList } from '../../components/TopProductsList';
import { useCurrentUser } from '../../auth/CurrentUserContext';
import { useLoad } from '../../hooks/useLoad';
import type { DailySales, GroupSales, ReportGroup } from '../../types/reports';
import { formatDay } from '../../utils/date';
import { formatMarkup } from '../../utils/markup';
import { formatMoney } from '../../utils/money';
import { reportGroupOptions } from '../../utils/reportGroups';
import { resolvePeriod, type PeriodPreset } from '../../utils/period';

const dayColumns: ReportColumn<DailySales>[] = [
  { label: 'День', render: (row) => formatDay(row.day), total: () => 'Разом' },
  {
    label: 'Чеків',
    alignRight: true,
    render: (row) => row.receipts,
    total: (rows) => sumBy(rows, (row) => row.receipts),
  },
  {
    label: 'Знижки',
    alignRight: true,
    render: (row) => formatMoney(row.discount ?? 0),
    total: (rows) => formatMoney(sumBy(rows, (row) => row.discount)),
  },
  {
    label: 'Виручка',
    alignRight: true,
    render: (row) => formatMoney(row.revenue ?? 0),
    total: (rows) => formatMoney(sumBy(rows, (row) => row.revenue)),
  },
];

const dayColumnsCost: ReportColumn<DailySales>[] = [
  {
    label: 'Собівартість',
    alignRight: true,
    render: (row) => formatMoney(row.cost ?? 0),
    total: (rows) => formatMoney(sumBy(rows, (row) => row.cost)),
  },
  {
    label: 'Валовий прибуток',
    alignRight: true,
    render: (row) => formatMoney(row.profit ?? 0),
    total: (rows) => formatMoney(sumBy(rows, (row) => row.profit)),
  },
  {
    label: 'Накрутка',
    alignRight: true,
    render: (row) => formatMarkup(row.revenue, row.cost),
    total: (rows) =>
      formatMarkup(
        sumBy(rows, (row) => row.revenue),
        sumBy(rows, (row) => row.cost),
      ),
  },
];

const groupColumns: ReportColumn<GroupSales>[] = [
  { label: 'Група', render: (row) => row.group, total: () => 'Разом' },
  {
    label: 'Продано, шт.',
    alignRight: true,
    render: (row) => row.quantity,
    total: (rows) => sumBy(rows, (row) => row.quantity),
  },
  {
    label: 'Знижки',
    alignRight: true,
    render: (row) => formatMoney(row.discount ?? 0),
    total: (rows) => formatMoney(sumBy(rows, (row) => row.discount)),
  },
  {
    label: 'Виручка',
    alignRight: true,
    render: (row) => formatMoney(row.revenue ?? 0),
    total: (rows) => formatMoney(sumBy(rows, (row) => row.revenue)),
  },
];

const groupColumnsCost: ReportColumn<GroupSales>[] = [
  {
    label: 'Собівартість',
    alignRight: true,
    render: (row) => formatMoney(row.cost ?? 0),
    total: (rows) => formatMoney(sumBy(rows, (row) => row.cost)),
  },
  {
    label: 'Валовий прибуток',
    alignRight: true,
    render: (row) => formatMoney(row.profit ?? 0),
    total: (rows) => formatMoney(sumBy(rows, (row) => row.profit)),
  },
  {
    label: 'Накрутка',
    alignRight: true,
    render: (row) => formatMarkup(row.revenue, row.cost),
    total: (rows) =>
      formatMarkup(
        sumBy(rows, (row) => row.revenue),
        sumBy(rows, (row) => row.cost),
      ),
  },
];

/** Sales for a period: key numbers, revenue and profit by day, top products and sales by brand/category. */
export const SalesReport = () => {
  const [preset, setPreset] = useState<PeriodPreset>('week');
  const [groupBy, setGroupBy] = useState<ReportGroup>('brand');
  const period = resolvePeriod(preset);
  const isOwner = useCurrentUser().role === 'OWNER';
  const dayCols = isOwner ? [...dayColumns, ...dayColumnsCost] : dayColumns;
  const groupCols = isOwner ? [...groupColumns, ...groupColumnsCost] : groupColumns;

  const sales = useLoad(() => Promise.all([getSummary(period), getSalesByDay(period)]), [preset]);
  const groups = useLoad(() => getSalesByGroup(period, groupBy), [preset, groupBy]);

  const summary = sales.data?.[0];
  const days = sales.data?.[1] ?? [];

  return (
    <Stack>
      <Group>
        <PeriodPicker value={preset} onChange={setPreset} />
      </Group>

      {summary ? (
        <SalesSummary
          summary={summary}
          showCost={isOwner}
          averageMarkup={formatMarkup(
            sumBy(days, (day) => day.revenue),
            sumBy(days, (day) => day.cost),
          )}
        />
      ) : (
        <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }}>
          <Skeleton h={84} />
          <Skeleton h={84} />
          <Skeleton h={84} />
          <Skeleton h={84} />
        </SimpleGrid>
      )}

      <Grid>
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <Paper withBorder p="md" radius="md" pos="relative" h="100%">
            <LoadingOverlay visible={sales.loading} />
            <Title order={4} mb="sm">
              {isOwner ? 'Виручка і прибуток по днях' : 'Виручка по днях'}
            </Title>
            <SalesByDayChart days={days} showCost={isOwner} />
          </Paper>
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Paper withBorder p="md" radius="md" pos="relative" h="100%">
            <LoadingOverlay visible={sales.loading} />
            <Title order={4} mb="sm">
              Топ товарів
            </Title>
            <TopProductsList products={summary?.topProducts ?? []} />
          </Paper>
        </Grid.Col>
      </Grid>

      <Paper withBorder p="md" radius="md" pos="relative">
        <LoadingOverlay visible={sales.loading} />
        <Title order={4} mb="sm">
          Продажі по днях
        </Title>
        <ReportTable
          rows={days}
          columns={dayCols}
          rowKey={(row) => row.day}
          emptyText="За цей період продажів не було"
        />
        {isOwner && (
          <Text size="sm" c="dimmed" mt="xs">
            Виручка — оплачена сума з урахуванням знижок; собівартість — закупівельна ціна на момент продажу.
          </Text>
        )}
      </Paper>

      <Paper withBorder p="md" radius="md" pos="relative">
        <LoadingOverlay visible={groups.loading} />
        <Group justify="space-between" mb="sm">
          <Title order={4}>{isOwner ? 'Продажі та прибуток' : 'Продажі по групах'}</Title>
          <SegmentedControl
            aria-label="Групування продажів"
            data={reportGroupOptions}
            value={groupBy}
            onChange={(value) => setGroupBy(value as ReportGroup)}
          />
        </Group>
        <ReportTable
          rows={groups.data ?? []}
          columns={groupCols}
          rowKey={(row) => row.group}
          emptyText="За цей період продажів не було"
        />
        {isOwner && (
          <Text size="sm" c="dimmed" mt="xs">
            Виручка — після знижок на товар і частки знижки на чек; собівартість — закупівельна ціна на момент продажу.
          </Text>
        )}
      </Paper>
    </Stack>
  );
};
