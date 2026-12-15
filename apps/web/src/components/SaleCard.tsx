import type { SaleDetail } from '@crm/shared';
import { Badge, Button, Card, Group, ScrollArea, Stack, Table, Text, Title } from '@mantine/core';
import { useLanguage } from '../hooks/useLanguage';
import { formatDateTime } from '../utils/date';
import { fiscalStatusLabel } from '../utils/fiscalStatus';
import { formatMoney } from '../utils/money';
import { paymentMethodLabel } from '../utils/paymentMethod';
import { returnStatusColor, returnStatusLabel } from '../utils/returnStatus';
import { saleSourceLabel } from '../utils/saleSource';

interface SaleCardProps {
  sale: SaleDetail;
  onReturn: () => void;
}

/** One sale with its items and the returns made against it. */
export const SaleCard = ({ sale, onReturn }: SaleCardProps) => {
  const { language } = useLanguage();

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-start">
        <Stack gap={4}>
          <Group gap="sm">
            <Title order={3}>Чек № {sale.id}</Title>
            {sale.returnStatus === 'FULL' && (
              <Badge color={returnStatusColor('FULL')} variant="light">
                {returnStatusLabel('FULL')}
              </Badge>
            )}
          </Group>
          <Text c="dimmed" size="sm">
            {formatDateTime(sale.createdAt)}
          </Text>
          <Group gap="md">
            <Text size="sm">{paymentMethodLabel(sale.paymentMethod, language)}</Text>
            <Text size="sm">{fiscalStatusLabel(sale.fiscalStatus)}</Text>
            <Text size="sm">{saleSourceLabel(sale.source)}</Text>
          </Group>
          <Text size="sm">{`Продавець: ${sale.sellerName ? sale.sellerName : '—'}`}</Text>
        </Stack>
        {sale.returnable && <Button onClick={onReturn}>Повернення</Button>}
      </Group>

      <ScrollArea type="auto">
        <Table striped miw={640}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Товар</Table.Th>
              <Table.Th ta="right">Продано / Повернено</Table.Th>
              <Table.Th ta="right">Ціна</Table.Th>
              <Table.Th ta="right">Знижка</Table.Th>
              <Table.Th ta="right">Сума</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {sale.items.map((item) => (
              <Table.Tr key={item.id}>
                <Table.Td>{item.productName}</Table.Td>
                <Table.Td ta="right">{`${item.quantity} / ${item.returnedQuantity}`}</Table.Td>
                <Table.Td ta="right" style={{ whiteSpace: 'nowrap' }}>
                  {formatMoney(item.price)}
                </Table.Td>
                <Table.Td ta="right" style={{ whiteSpace: 'nowrap' }}>
                  {formatMoney(item.discount)}
                </Table.Td>
                <Table.Td ta="right" fw={500} style={{ whiteSpace: 'nowrap' }}>
                  {formatMoney(item.amount)}
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </ScrollArea>

      {sale.returns.length > 0 && (
        <Stack gap="xs">
          <Title order={4}>Повернення</Title>
          {sale.returns.map((saleReturn) => (
            <Card key={saleReturn.id} withBorder padding="sm" data-testid="sale-return">
              <Group justify="space-between">
                <Text size="sm">{formatDateTime(saleReturn.createdAt)}</Text>
                <Text fw={500}>{formatMoney(saleReturn.total)}</Text>
              </Group>
              <Group gap="md">
                <Text size="sm">{paymentMethodLabel(saleReturn.paymentMethod, language)}</Text>
                <Text size="sm">{fiscalStatusLabel(saleReturn.fiscalStatus)}</Text>
              </Group>
              <Text size="sm">{`Провів: ${saleReturn.userName ? saleReturn.userName : '—'}`}</Text>
              {saleReturn.comment && (
                <Text size="sm" c="dimmed">
                  {saleReturn.comment}
                </Text>
              )}
            </Card>
          ))}
        </Stack>
      )}
    </Stack>
  );
};
