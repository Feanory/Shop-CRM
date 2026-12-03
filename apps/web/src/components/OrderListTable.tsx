import type { OrderList, OrderListItem } from '@crm/shared';
import { Button, Group, Stack, Text, Title } from '@mantine/core';
import { formatMoney } from '../utils/money';
import { orderListTitle } from '../utils/orderList';
import { ReportTable } from './ReportTable';
import type { ReportColumn } from './ReportTable';

interface OrderListTableProps {
  list: OrderList;
  onCopy: () => void;
}

const formatSum = (sum: string | null) => {
  if (sum === null) {
    return '—';
  }
  return formatMoney(sum);
};

/** Order list for the supplier; the total comes from the API, not from the browser. */
export const OrderListTable = ({ list, onCopy }: OrderListTableProps) => {
  const columns: ReportColumn<OrderListItem>[] = [
    {
      label: 'Товар',
      render: (item) => (
        <>
          <Text size="sm">{item.name}</Text>
          <Text size="xs" c="dimmed">
            {item.sku}
          </Text>
        </>
      ),
      total: () => 'Разом',
    },
    { label: 'Залишок', render: (item) => item.stock, alignRight: true },
    { label: 'Продано за 30 днів', render: (item) => item.sold, alignRight: true },
    { label: 'Замовити', render: (item) => item.order, alignRight: true },
    { label: 'Сума', render: (item) => formatSum(item.sum), alignRight: true, total: () => formatSum(list.total) },
  ];

  return (
    <Stack gap="sm">
      <Group justify="space-between">
        <Title order={4}>{orderListTitle(list)}</Title>
        <Button variant="light" onClick={onCopy} disabled={list.items.length === 0}>
          Скопіювати
        </Button>
      </Group>
      <ReportTable
        rows={list.items}
        columns={columns}
        rowKey={(item) => item.productId}
        emptyText="Замовляти нічого не треба"
      />
    </Stack>
  );
};
