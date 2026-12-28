import type { SaleDetail, SalesChannel } from '@crm/shared';
import { Badge, Button, Card, Group, ScrollArea, Select, Stack, Table, Text, Title } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../hooks/useFormat';
import { useIsCompact } from '../hooks/useIsCompact';
import { useLanguage } from '../hooks/useLanguage';
import { fiscalStatusLabel } from '../utils/fiscalStatus';
import { paymentMethodLabel } from '../utils/paymentMethod';
import { returnStatusColor, returnStatusLabel } from '../utils/returnStatus';
import { saleSourceLabel } from '../utils/saleSource';
import { salesChannelLabel } from '../utils/salesChannel';
import { CompactList } from './CompactList';

interface SaleCardProps {
  sale: SaleDetail;
  onReturn: () => void;
  onChannelChange: (channel: SalesChannel) => void;
  /** True while a new channel is being saved. */
  savingChannel: boolean;
}

/** One sale with its items and the returns made against it. */
export const SaleCard = ({ sale, onReturn, onChannelChange, savingChannel }: SaleCardProps) => {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const { formatDateTime, formatMoney } = useFormat();
  const isCompact = useIsCompact();

  const channels: SalesChannel[] = ['INSTAGRAM', 'HOROSHOP'];

  const handleChannelChange = (value: string | null) => {
    if (value !== null && value !== sale.channel) {
      onChannelChange(value as SalesChannel);
    }
  };

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-start">
        <Stack gap={4}>
          <Group gap="sm">
            <Title order={3}>{t('sales.saleTitle', { id: sale.id })}</Title>
            {sale.returnStatus === 'FULL' && (
              <Badge color={returnStatusColor('FULL')} variant="light">
                {returnStatusLabel('FULL', language)}
              </Badge>
            )}
          </Group>
          <Text c="dimmed" size="sm">
            {formatDateTime(sale.createdAt)}
          </Text>
          <Group gap="md">
            <Text size="sm">{paymentMethodLabel(sale.paymentMethod, language)}</Text>
            <Text size="sm">{fiscalStatusLabel(sale.fiscalStatus, language)}</Text>
            <Text size="sm">{saleSourceLabel(sale.source, language)}</Text>
          </Group>
          <Text size="sm">{t('sales.sellerLine', { name: sale.sellerName ? sale.sellerName : '—' })}</Text>
          {sale.source === 'POS' ? (
            <Select
              label={t('sales.channel')}
              placeholder={salesChannelLabel(null, language)}
              data={channels.map((channel) => ({ value: channel, label: salesChannelLabel(channel, language) }))}
              value={sale.channel}
              onChange={handleChannelChange}
              allowDeselect={false}
              disabled={savingChannel}
              w={200}
            />
          ) : (
            <Text size="sm">{`${t('sales.channel')}: ${salesChannelLabel(sale.channel, language)}`}</Text>
          )}
          {Number(sale.surcharge) > 0 && (
            <Text size="sm">{t('sales.surchargeLine', { sum: formatMoney(sale.surcharge) })}</Text>
          )}
        </Stack>
        {sale.returnable && <Button onClick={onReturn}>{t('sales.returnAction')}</Button>}
      </Group>

      {isCompact ? (
        <CompactList
          items={sale.items.map((item) => ({
            key: item.id,
            title: item.productName,
            details: (
              <>
                <div>{`${t('sales.price')}: ${formatMoney(item.price)}`}</div>
                {Number(item.discount) > 0 && <div>{`${t('sales.discount')}: ${formatMoney(item.discount)}`}</div>}
                <div>{`${t('sales.soldReturned')}: ${item.quantity} / ${item.returnedQuantity}`}</div>
              </>
            ),
            value: formatMoney(item.amount),
          }))}
        />
      ) : (
        <ScrollArea type="auto">
          <Table striped miw={640}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t('sales.product')}</Table.Th>
                <Table.Th ta="right">{t('sales.soldReturned')}</Table.Th>
                <Table.Th ta="right">{t('sales.price')}</Table.Th>
                <Table.Th ta="right">{t('sales.discount')}</Table.Th>
                <Table.Th ta="right">{t('sales.total')}</Table.Th>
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
      )}

      {sale.returns.length > 0 && (
        <Stack gap="xs">
          <Title order={4}>{t('sales.returns')}</Title>
          {sale.returns.map((saleReturn) => (
            <Card key={saleReturn.id} withBorder padding="sm" data-testid="sale-return">
              <Group justify="space-between">
                <Text size="sm">{formatDateTime(saleReturn.createdAt)}</Text>
                <Text fw={500}>{formatMoney(saleReturn.total)}</Text>
              </Group>
              <Group gap="md">
                <Text size="sm">{paymentMethodLabel(saleReturn.paymentMethod, language)}</Text>
                <Text size="sm">{fiscalStatusLabel(saleReturn.fiscalStatus, language)}</Text>
              </Group>
              <Text size="sm">{t('sales.processedBy', { name: saleReturn.userName ? saleReturn.userName : '—' })}</Text>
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
