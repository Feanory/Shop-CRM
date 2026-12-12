import type { ReceiptSummary } from '@crm/shared';
import { Badge, ScrollArea, Table, Text } from '@mantine/core';
import { formatDateTime } from '../utils/date';
import { formatMoney } from '../utils/money';
import { receiptStatusColor, receiptStatusLabel } from '../utils/receiptStatus';

interface ReceiptsTableProps {
  receipts: ReceiptSummary[];
  onOpen: (receipt: ReceiptSummary) => void;
}

/** List of goods receipts, newest first. Click a row to open the receipt. */
export const ReceiptsTable = ({ receipts, onOpen }: ReceiptsTableProps) => {
  if (receipts.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl">
        Накладних немає
      </Text>
    );
  }

  return (
    <ScrollArea type="auto">
      <Table striped highlightOnHover miw={760}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>№</Table.Th>
            <Table.Th>Дата</Table.Th>
            <Table.Th>Постачальник</Table.Th>
            <Table.Th>Накладна постачальника</Table.Th>
            <Table.Th ta="right">Позицій</Table.Th>
            <Table.Th ta="right">Сума</Table.Th>
            <Table.Th>Статус</Table.Th>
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
                  {receiptStatusLabel(receipt.status)}
                </Badge>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </ScrollArea>
  );
};
