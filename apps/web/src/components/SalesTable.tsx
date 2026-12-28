import type { SaleListItem } from '@crm/shared';
import { Badge, ScrollArea, Table, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../hooks/useFormat';
import { useIsCompact } from '../hooks/useIsCompact';
import { useLanguage } from '../hooks/useLanguage';
import { paymentMethodLabel } from '../utils/paymentMethod';
import { returnStatusColor, returnStatusLabel } from '../utils/returnStatus';
import { saleSourceLabel } from '../utils/saleSource';
import { salesChannelLabel } from '../utils/salesChannel';
import { CompactList } from './CompactList';

interface SalesTableProps {
  sales: SaleListItem[];
  onOpen: (sale: SaleListItem) => void;
}

/** Sales of one day. Click a row to open the sale. */
export const SalesTable = ({ sales, onOpen }: SalesTableProps) => {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const { formatDateTime, formatMoney } = useFormat();
  const isCompact = useIsCompact();

  if (sales.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl">
        {t('sales.empty')}
      </Text>
    );
  }

  if (isCompact) {
    return (
      <CompactList
        items={sales.map((sale) => ({
          key: sale.id,
          title: `${t('common.number')}${sale.id}, ${formatDateTime(sale.createdAt)}`,
          details: [
            paymentMethodLabel(sale.paymentMethod, language),
            saleSourceLabel(sale.source, language),
            salesChannelLabel(sale.channel, language),
            sale.sellerName,
          ]
            .filter(Boolean)
            .join(', '),
          value: formatMoney(sale.total),
          extra: sale.returnStatus !== 'NONE' && (
            <Badge color={returnStatusColor(sale.returnStatus)}>{returnStatusLabel(sale.returnStatus, language)}</Badge>
          ),
          onClick: () => onOpen(sale),
        }))}
      />
    );
  }

  return (
    <ScrollArea type="auto">
      <Table striped highlightOnHover miw={740}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{t('common.number')}</Table.Th>
            <Table.Th>{t('sales.time')}</Table.Th>
            <Table.Th ta="right">{t('sales.total')}</Table.Th>
            <Table.Th>{t('sales.payment')}</Table.Th>
            <Table.Th>{t('sales.source')}</Table.Th>
            <Table.Th>{t('sales.channel')}</Table.Th>
            <Table.Th>{t('sales.seller')}</Table.Th>
            <Table.Th>{t('sales.returns')}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {sales.map((sale) => (
            <Table.Tr key={sale.id} onClick={() => onOpen(sale)} style={{ cursor: 'pointer' }}>
              <Table.Td ff="monospace">{sale.id}</Table.Td>
              <Table.Td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(sale.createdAt)}</Table.Td>
              <Table.Td ta="right" fw={500} style={{ whiteSpace: 'nowrap' }}>
                {formatMoney(sale.total)}
              </Table.Td>
              <Table.Td>{paymentMethodLabel(sale.paymentMethod, language)}</Table.Td>
              <Table.Td>{saleSourceLabel(sale.source, language)}</Table.Td>
              <Table.Td>{salesChannelLabel(sale.channel, language)}</Table.Td>
              <Table.Td>{sale.sellerName ? sale.sellerName : '—'}</Table.Td>
              <Table.Td>
                {sale.returnStatus !== 'NONE' && (
                  <Badge color={returnStatusColor(sale.returnStatus)} variant="light">
                    {returnStatusLabel(sale.returnStatus, language)}
                  </Badge>
                )}
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </ScrollArea>
  );
};
