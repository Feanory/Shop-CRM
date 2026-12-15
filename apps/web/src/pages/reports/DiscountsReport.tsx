import { Group, LoadingOverlay, Paper, Stack, Text } from '@mantine/core';
import type { TFunction } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getDiscountedLines } from '../../api/reports';
import { PeriodPicker } from '../../components/PeriodPicker';
import { ReportTable, sumBy, type ReportColumn } from '../../components/ReportTable';
import { useFormat } from '../../hooks/useFormat';
import { useLoad } from '../../hooks/useLoad';
import type { DiscountedLine } from '../../types/reports';
import { resolvePeriod, type PeriodPreset } from '../../utils/period';

type Format = ReturnType<typeof useFormat>;

const MAX_ROWS = 500;

/** Price × quantity before the discount. Display only. */
const sumBefore = (line: DiscountedLine): number => Number(line.price) * line.quantity;

const paid = (line: DiscountedLine): number => sumBefore(line) - Number(line.discount);

const discountColumns = (t: TFunction, format: Format): ReportColumn<DiscountedLine>[] => [
  {
    label: t('reports.date'),
    render: (line) => format.formatDateTime(line.sale.createdAt),
    total: () => t('reports.total'),
  },
  { label: t('reports.receipt'), render: (line) => t('reports.receiptNumber', { id: line.sale.id }) },
  {
    label: t('reports.product'),
    render: (line) => (
      <>
        <Text size="sm">{line.product.name}</Text>
        <Text size="xs" c="dimmed">
          {line.product.sku}
        </Text>
      </>
    ),
  },
  {
    label: t('reports.qty'),
    alignRight: true,
    render: (line) => line.quantity,
    total: (lines) => sumBy(lines, (line) => line.quantity),
  },
  { label: t('reports.price'), alignRight: true, render: (line) => format.formatMoney(line.price) },
  {
    label: t('reports.discount'),
    alignRight: true,
    render: (line) => (
      <Text size="sm" c="red" span>
        −{format.formatMoney(line.discount)} ({format.formatDiscountShare(line.discount, sumBefore(line))})
      </Text>
    ),
    total: (lines) => {
      const discount = sumBy(lines, (line) => line.discount);
      return `−${format.formatMoney(discount)} (${format.formatDiscountShare(discount, sumBy(lines, sumBefore))})`;
    },
  },
  {
    label: t('reports.paid'),
    alignRight: true,
    render: (line) => format.formatMoney(paid(line)),
    total: (lines) => format.formatMoney(sumBy(lines, paid)),
  },
];

/** Every product sold with a discount in a period: what it cost on the shelf, the discount and what was paid. */
export const DiscountsReport = () => {
  const { t } = useTranslation();
  const format = useFormat();
  const [preset, setPreset] = useState<PeriodPreset>('month');
  const report = useLoad(() => getDiscountedLines(resolvePeriod(preset)), [preset]);
  const lines = report.data ?? [];

  return (
    <Stack>
      <Group>
        <PeriodPicker value={preset} onChange={setPreset} />
      </Group>
      <Paper withBorder p="md" radius="md" pos="relative" mih={160}>
        <LoadingOverlay visible={report.loading} />
        <ReportTable
          rows={lines}
          columns={discountColumns(t, format)}
          rowKey={(line) => line.id}
          emptyText={t('reports.noDiscounts')}
          maxHeight="calc(100dvh - 330px)"
        />
        <Text size="sm" c="dimmed" mt="xs">
          {t('reports.discountNote')}
        </Text>
        {lines.length >= MAX_ROWS && (
          <Text size="sm" c="dimmed" mt="xs">
            {t('reports.limitNote', { max: MAX_ROWS })}
          </Text>
        )}
      </Paper>
    </Stack>
  );
};
