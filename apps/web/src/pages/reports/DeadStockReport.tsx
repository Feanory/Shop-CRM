import { Group, LoadingOverlay, Paper, SegmentedControl, Stack, Text, Title } from '@mantine/core';
import { useState } from 'react';
import { getDeadStock } from '../../api/reports';
import { ReportTable, sumBy, type ReportColumn } from '../../components/ReportTable';
import { useLoad } from '../../hooks/useLoad';
import type { DeadStockRow } from '../../types/reports';
import { formatDateTime } from '../../utils/date';
import { formatMoney } from '../../utils/money';

const dayOptions = [
  { value: '30', label: '30 днів' },
  { value: '60', label: '60 днів' },
  { value: '90', label: '90 днів' },
  { value: '180', label: '180 днів' },
];

const columns: ReportColumn<DeadStockRow>[] = [
  {
    label: 'Артикул',
    render: (row) => (
      <Text span ff="monospace">
        {row.sku}
      </Text>
    ),
    total: () => 'Разом',
  },
  { label: 'Назва', render: (row) => row.name },
  { label: 'Бренд', render: (row) => row.brand },
  {
    label: 'Залишок',
    alignRight: true,
    render: (row) => row.stock,
    total: (rows) => sumBy(rows, (row) => row.stock),
  },
  {
    label: 'Заморожено',
    alignRight: true,
    render: (row) => formatMoney(row.costValue ?? 0),
    total: (rows) => formatMoney(sumBy(rows, (row) => row.costValue)),
  },
  {
    label: 'Останній продаж',
    render: (row) => (row.lastSaleAt ? formatDateTime(row.lastSaleAt) : 'ніколи'),
  },
];

/** Dead stock (неліквід): products in stock without sales for N days, most money frozen first. */
export const DeadStockReport = () => {
  const [days, setDays] = useState('60');
  const report = useLoad(() => getDeadStock(Number(days)), [days]);

  return (
    <Paper withBorder p="md" radius="md" pos="relative">
      <LoadingOverlay visible={report.loading} />
      <Stack>
        <Group justify="space-between">
          <Title order={4}>Без продажів за</Title>
          <SegmentedControl aria-label="Без продажів за" data={dayOptions} value={days} onChange={setDays} />
        </Group>
        <Text c="dimmed" size="sm">
          Товари на складі, які не продавались за обраний період. Кандидати на акцію або повернення постачальнику.
        </Text>
        <ReportTable
          rows={report.data ?? []}
          columns={columns}
          rowKey={(row) => row.id}
          emptyText="Усе продається — неліквіду немає"
        />
      </Stack>
    </Paper>
  );
};
