import type { OrderList, OrderListItem } from '@crm/shared';
import { Button, Group, Stack, Text, Title } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../hooks/useFormat';
import { ReportTable } from './ReportTable';
import type { ReportColumn } from './ReportTable';

interface OrderListTableProps {
  list: OrderList;
  onCopy: () => void;
}

/** Order list for the supplier; the total comes from the API, not from the browser. */
export const OrderListTable = ({ list, onCopy }: OrderListTableProps) => {
  const { t } = useTranslation();
  const { formatMoney, orderListTitle } = useFormat();

  const formatSum = (sum: string | null) => {
    if (sum === null) {
      return '—';
    }
    return formatMoney(sum);
  };

  const columns: ReportColumn<OrderListItem>[] = [
    {
      label: t('orderList.product'),
      render: (item) => (
        <>
          <Text size="sm">{item.name}</Text>
          <Text size="xs" c="dimmed">
            {item.sku}
          </Text>
        </>
      ),
      total: () => t('reports.total'),
    },
    { label: t('orderList.stock'), render: (item) => item.stock, alignRight: true },
    { label: t('orderList.sold'), render: (item) => item.sold, alignRight: true },
    { label: t('orderList.order'), render: (item) => item.order, alignRight: true },
    {
      label: t('orderList.sum'),
      render: (item) => formatSum(item.sum),
      alignRight: true,
      total: () => formatSum(list.total),
    },
  ];

  return (
    <Stack gap="sm">
      <Group justify="space-between">
        <Title order={4}>{orderListTitle(list)}</Title>
        <Button variant="light" onClick={onCopy} disabled={list.items.length === 0}>
          {t('orderList.copy')}
        </Button>
      </Group>
      <ReportTable
        rows={list.items}
        columns={columns}
        rowKey={(item) => item.productId}
        emptyText={t('orderList.empty')}
      />
    </Stack>
  );
};
