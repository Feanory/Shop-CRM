import type { ReceiptSummary } from '@crm/shared';
import { Badge, ScrollArea, Table, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../hooks/useFormat';
import { useIsCompact } from '../hooks/useIsCompact';
import { useLanguage } from '../hooks/useLanguage';
import { receiptStatusColor, receiptStatusLabel } from '../utils/receiptStatus';
import { CompactList } from './CompactList';

interface ReceiptsTableProps {
  receipts: ReceiptSummary[];
  onOpen: (receipt: ReceiptSummary) => void;
}

/** List of goods receipts, newest first. Click a row to open the receipt. */
export const ReceiptsTable = ({ receipts, onOpen }: ReceiptsTableProps) => {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const { formatDateTime, formatMoney } = useFormat();
  const isCompact = useIsCompact();

  if (receipts.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl">
        {t('receipts.empty')}
      </Text>
    );
  }

  if (isCompact) {
    return (
      <CompactList
        items={receipts.map((receipt) => ({
          key: receipt.id,
          title: receipt.supplier?.name ?? '—',
          details: (
            <>
              <div>{`${t('common.number')}${receipt.id}, ${formatDateTime(receipt.postedAt ?? receipt.createdAt)}`}</div>
              {receipt.invoiceNumber && <div>{`${t('receipts.supplierInvoice')}: ${receipt.invoiceNumber}`}</div>}
              <div>{`${t('receipts.items')}: ${receipt.itemCount}`}</div>
            </>
          ),
          value: formatMoney(receipt.total),
          extra: (
            <Badge color={receiptStatusColor(receipt.status)}>{receiptStatusLabel(receipt.status, language)}</Badge>
          ),
          onClick: () => onOpen(receipt),
        }))}
      />
    );
  }

  return (
    <ScrollArea type="auto">
      <Table striped highlightOnHover miw={760}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{t('common.number')}</Table.Th>
            <Table.Th>{t('receipts.date')}</Table.Th>
            <Table.Th>{t('receipts.supplier')}</Table.Th>
            <Table.Th>{t('receipts.supplierInvoice')}</Table.Th>
            <Table.Th ta="right">{t('receipts.items')}</Table.Th>
            <Table.Th ta="right">{t('receipts.total')}</Table.Th>
            <Table.Th>{t('receipts.status')}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {receipts.map((receipt) => (
            <Table.Tr key={receipt.id} onClick={() => onOpen(receipt)} style={{ cursor: 'pointer' }}>
              <Table.Td ff="monospace">{receipt.id}</Table.Td>
              <Table.Td style={{ whiteSpace: 'nowrap' }}>
                {formatDateTime(receipt.postedAt ?? receipt.createdAt)}
              </Table.Td>
              <Table.Td>{receipt.supplier?.name ?? '—'}</Table.Td>
              <Table.Td c="dimmed">{receipt.invoiceNumber}</Table.Td>
              <Table.Td ta="right">{receipt.itemCount}</Table.Td>
              <Table.Td ta="right" fw={500} style={{ whiteSpace: 'nowrap' }}>
                {formatMoney(receipt.total)}
              </Table.Td>
              <Table.Td>
                <Badge color={receiptStatusColor(receipt.status)} variant="light">
                  {receiptStatusLabel(receipt.status, language)}
                </Badge>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </ScrollArea>
  );
};
