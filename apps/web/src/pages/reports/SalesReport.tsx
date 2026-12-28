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
import type { TFunction } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getSalesByChannel, getSalesByDay, getSalesByGroup, getSummary } from '../../api/reports';
import { PeriodPicker } from '../../components/PeriodPicker';
import { ReportTable, sumBy, type ReportColumn } from '../../components/ReportTable';
import { SalesByChannelTable } from '../../components/SalesByChannelTable';
import { SalesByDayChart } from '../../components/SalesByDayChart';
import { SalesSummary } from '../../components/SalesSummary';
import { TopProductsList } from '../../components/TopProductsList';
import { useCurrentUser } from '../../auth/CurrentUserContext';
import { useFormat } from '../../hooks/useFormat';
import { useLanguage } from '../../hooks/useLanguage';
import { useLoad } from '../../hooks/useLoad';
import type { DailySales, GroupSales, ReportGroup } from '../../types/reports';
import { reportGroupOptions } from '../../utils/reportGroups';
import { resolvePeriod, type PeriodPreset } from '../../utils/period';

type Format = ReturnType<typeof useFormat>;

/** The money fields that days and groups have in common. */
interface MoneyRow {
  discount: string | null;
  revenue: string | null;
  cost?: string | null;
  profit?: string | null;
}

/** Discounts and revenue, for everyone. */
const moneyColumns = <Row extends MoneyRow>(t: TFunction, format: Format): ReportColumn<Row>[] => [
  {
    label: t('reports.discounts'),
    alignRight: true,
    render: (row) => format.formatMoney(row.discount ?? 0),
    total: (rows) => format.formatMoney(sumBy(rows, (row) => row.discount)),
  },
  {
    label: t('reports.revenue'),
    alignRight: true,
    render: (row) => format.formatMoney(row.revenue ?? 0),
    total: (rows) => format.formatMoney(sumBy(rows, (row) => row.revenue)),
  },
];

/** Cost, profit and markup, for the owner only. */
const costColumns = <Row extends MoneyRow>(t: TFunction, format: Format): ReportColumn<Row>[] => [
  {
    label: t('reports.cost'),
    alignRight: true,
    render: (row) => format.formatMoney(row.cost ?? 0),
    total: (rows) => format.formatMoney(sumBy(rows, (row) => row.cost)),
  },
  {
    label: t('reports.grossProfit'),
    alignRight: true,
    render: (row) => format.formatMoney(row.profit ?? 0),
    total: (rows) => format.formatMoney(sumBy(rows, (row) => row.profit)),
  },
  {
    label: t('reports.markup'),
    alignRight: true,
    render: (row) => format.formatMarkup(row.revenue, row.cost),
    total: (rows) =>
      format.formatMarkup(
        sumBy(rows, (row) => row.revenue),
        sumBy(rows, (row) => row.cost),
      ),
  },
];

const dayColumns = (t: TFunction, format: Format, isOwner: boolean): ReportColumn<DailySales>[] => {
  const columns: ReportColumn<DailySales>[] = [
    { label: t('reports.day'), render: (row) => format.formatDay(row.day), total: () => t('reports.total') },
    {
      label: t('reports.receipts'),
      alignRight: true,
      render: (row) => row.receipts,
      total: (rows) => sumBy(rows, (row) => row.receipts),
    },
    ...moneyColumns<DailySales>(t, format),
  ];
  if (isOwner) {
    columns.push(...costColumns<DailySales>(t, format));
  }
  return columns;
};

const groupColumns = (t: TFunction, format: Format, isOwner: boolean): ReportColumn<GroupSales>[] => {
  const columns: ReportColumn<GroupSales>[] = [
    { label: t('reports.group'), render: (row) => row.group, total: () => t('reports.total') },
    {
      label: t('reports.soldPcs'),
      alignRight: true,
      render: (row) => row.quantity,
      total: (rows) => sumBy(rows, (row) => row.quantity),
    },
    ...moneyColumns<GroupSales>(t, format),
  ];
  if (isOwner) {
    columns.push(...costColumns<GroupSales>(t, format));
  }
  return columns;
};

/** Sales for a period: key numbers, revenue and profit by day, top products and sales by brand/category. */
export const SalesReport = () => {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const format = useFormat();
  const [preset, setPreset] = useState<PeriodPreset>('week');
  const [groupBy, setGroupBy] = useState<ReportGroup>('brand');
  const period = resolvePeriod(preset);
  const isOwner = useCurrentUser().role === 'OWNER';

  const sales = useLoad(() => Promise.all([getSummary(period), getSalesByDay(period)]), [preset]);
  const groups = useLoad(() => getSalesByGroup(period, groupBy), [preset, groupBy]);

  const channels = useLoad(() => getSalesByChannel(period), [preset]);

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
          averageMarkup={format.formatMarkup(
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
              {isOwner ? t('reports.revenueProfitByDay') : t('reports.revenueByDay')}
            </Title>
            <SalesByDayChart days={days} showCost={isOwner} />
          </Paper>
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Paper withBorder p="md" radius="md" pos="relative" h="100%">
            <LoadingOverlay visible={sales.loading} />
            <Title order={4} mb="sm">
              {t('reports.topProducts')}
            </Title>
            <TopProductsList products={summary?.topProducts ?? []} />
          </Paper>
        </Grid.Col>
      </Grid>

      <Paper withBorder p="md" radius="md" pos="relative">
        <LoadingOverlay visible={channels.loading} />
        <Title order={4} mb="sm">
          {t('reports.salesByChannel')}
        </Title>
        <SalesByChannelTable rows={channels.data ?? []} showCost={isOwner} />
      </Paper>

      <Paper withBorder p="md" radius="md" pos="relative">
        <LoadingOverlay visible={sales.loading} />
        <Title order={4} mb="sm">
          {t('reports.salesByDay')}
        </Title>
        <ReportTable
          rows={days}
          columns={dayColumns(t, format, isOwner)}
          rowKey={(row) => row.day}
          emptyText={t('reports.noSales')}
        />
        {isOwner && (
          <Text size="sm" c="dimmed" mt="xs">
            {t('reports.dayNote')}
          </Text>
        )}
      </Paper>

      <Paper withBorder p="md" radius="md" pos="relative">
        <LoadingOverlay visible={groups.loading} />
        <Group justify="space-between" mb="sm">
          <Title order={4}>{isOwner ? t('reports.salesAndProfit') : t('reports.salesByGroup')}</Title>
          <SegmentedControl
            aria-label={t('reports.groupByLabel')}
            data={reportGroupOptions(language)}
            value={groupBy}
            onChange={(value) => setGroupBy(value as ReportGroup)}
          />
        </Group>
        <ReportTable
          rows={groups.data ?? []}
          columns={groupColumns(t, format, isOwner)}
          rowKey={(row) => row.group}
          emptyText={t('reports.noSales')}
        />
        {isOwner && (
          <Text size="sm" c="dimmed" mt="xs">
            {t('reports.groupNote')}
          </Text>
        )}
      </Paper>
    </Stack>
  );
};
