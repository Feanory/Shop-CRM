import type { StocktakeSummary } from '@crm/shared';
import { Badge, ScrollArea, Table, Text } from '@mantine/core';
import { formatDateTime } from '../utils/date';
import { formatMoney } from '../utils/money';
import { stocktakeScopeLabel, stocktakeStatusColor, stocktakeStatusLabel } from '../utils/stocktakeStatus';

interface StocktakesTableProps {
  stocktakes: StocktakeSummary[];
  onOpen: (stocktake: StocktakeSummary) => void;
}

/** Money of a posted stocktake; nothing while it is still being counted. */
const postedMoney = (stocktake: StocktakeSummary, value: string): string => {
  if (stocktake.status !== 'POSTED') {
    return '';
  }
  return formatMoney(value);
};

/** List of stocktakes, newest first. Click a row to open one. */
export const StocktakesTable = ({ stocktakes, onOpen }: StocktakesTableProps) => {
  if (stocktakes.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl">
        Ревізій ще не було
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
            <Table.Th>Що рахували</Table.Th>
            <Table.Th ta="right">Пораховано</Table.Th>
            <Table.Th ta="right">Недостача</Table.Th>
            <Table.Th ta="right">Надлишок</Table.Th>
            <Table.Th>Статус</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {stocktakes.map((stocktake) => (
            <Table.Tr key={stocktake.id} onClick={() => onOpen(stocktake)} style={{ cursor: 'pointer' }}>
              <Table.Td ff="monospace">{stocktake.id}</Table.Td>
              <Table.Td style={{ whiteSpace: 'nowrap' }}>
                {formatDateTime(stocktake.postedAt ?? stocktake.createdAt)}
              </Table.Td>
              <Table.Td>
                <Text>{stocktakeScopeLabel(stocktake)}</Text>
                {stocktake.note && (
                  <Text size="xs" c="dimmed">
                    {stocktake.note}
                  </Text>
                )}
              </Table.Td>
              <Table.Td ta="right">
                {stocktake.countedCount} з {stocktake.itemCount}
              </Table.Td>
              <Table.Td ta="right" c="red" style={{ whiteSpace: 'nowrap' }}>
                {postedMoney(stocktake, stocktake.shortageCost)}
              </Table.Td>
              <Table.Td ta="right" c="green" style={{ whiteSpace: 'nowrap' }}>
                {postedMoney(stocktake, stocktake.surplusCost)}
              </Table.Td>
              <Table.Td>
                <Badge color={stocktakeStatusColor(stocktake.status)} variant="light">
                  {stocktakeStatusLabel(stocktake.status)}
                </Badge>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </ScrollArea>
  );
};
