import { Group, LoadingOverlay, Paper, Stack, Text } from '@mantine/core';
import { useState } from 'react';
import { getDiscountedLines } from '../../api/reports';
import { PeriodPicker } from '../../components/PeriodPicker';
import { ReportTable, sumBy, type ReportColumn } from '../../components/ReportTable';
import { useLoad } from '../../hooks/useLoad';
import type { DiscountedLine } from '../../types/reports';
import { formatDateTime } from '../../utils/date';
import { formatDiscountShare } from '../../utils/discount';
import { formatMoney } from '../../utils/money';
import { resolvePeriod, type PeriodPreset } from '../../utils/period';

const MAX_ROWS = 500;

/** Price × quantity before the discount. Display only. */
const sumBefore = (line: DiscountedLine): number => Number(line.price) * line.quantity;

const paid = (line: DiscountedLine): number => sumBefore(line) - Number(line.discount);

const columns: ReportColumn<DiscountedLine>[] = [
  { label: 'Дата', render: (line) => formatDateTime(line.sale.createdAt), total: () => 'Разом' },
  { label: 'Чек', render: (line) => `№${line.sale.id}` },
  {
    label: 'Товар',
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
    label: 'К-сть',
    alignRight: true,
    render: (line) => line.quantity,
    total: (lines) => sumBy(lines, (line) => line.quantity),
  },
  { label: 'Ціна', alignRight: true, render: (line) => formatMoney(line.price) },
  {
    label: 'Знижка',
    alignRight: true,
    render: (line) => (
      <Text size="sm" c="red" span>
        −{formatMoney(line.discount)} ({formatDiscountShare(line.discount, sumBefore(line))})
      </Text>
    ),
    total: (lines) => {
      const discount = sumBy(lines, (line) => line.discount);
      return `−${formatMoney(discount)} (${formatDiscountShare(discount, sumBy(lines, sumBefore))})`;
    },
  },
  {
    label: 'Сплачено',
    alignRight: true,
    render: (line) => formatMoney(paid(line)),
    total: (lines) => formatMoney(sumBy(lines, paid)),
  },
];

/** Every product sold with a discount in a period: what it cost on the shelf, the discount and what was paid. */
export const DiscountsReport = () => {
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
          columns={columns}
          rowKey={(line) => line.id}
          emptyText="За цей період знижок не було"
          maxHeight="calc(100dvh - 330px)"
        />
        <Text size="sm" c="dimmed" mt="xs">
          Знижка рядка — власна знижка на товар разом із його часткою знижки на чек.
        </Text>
        {lines.length >= MAX_ROWS && (
          <Text size="sm" c="dimmed" mt="xs">
            Показано останні {MAX_ROWS} рядків. Звузьте період.
          </Text>
        )}
      </Paper>
    </Stack>
  );
};
