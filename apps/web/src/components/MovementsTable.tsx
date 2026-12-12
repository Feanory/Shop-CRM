import type { MovementType } from '@crm/shared';
import { Badge, ScrollArea, Table, Text } from '@mantine/core';
import { formatDateTime } from '../utils/date';
import { formatMoney } from '../utils/money';
import { formatQuantityChange, movementTypeInfo } from '../utils/movementType';

/** The fields this table needs; fits both product history and the movements journal. */
export interface MovementRow {
  id: number;
  type: MovementType;
  quantity: number;
  unitCost?: string | null;
  note: string | null;
  saleId?: number | null;
  createdAt: string;
  product?: { sku: string; name: string };
}

/** Comment cell text: sale reference first, then the note. */
const movementComment = (movement: MovementRow): string => {
  if (movement.saleId) {
    if (movement.note) {
      return `Чек №${movement.saleId} · ${movement.note}`;
    }
    return `Чек №${movement.saleId}`;
  }
  return movement.note ?? '';
};

interface MovementsTableProps {
  movements: MovementRow[];
  /** Show the product column (journal of all products). */
  withProduct?: boolean;
  maxHeight?: number | string;
  /** Show the cost column (owners only). */
  showCost?: boolean;
}

/** Stock ledger: date, operation, signed quantity, cost and comment. */
export const MovementsTable = ({
  movements,
  withProduct = false,
  maxHeight = 400,
  showCost = true,
}: MovementsTableProps) => {
  if (movements.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="lg">
        Рухів немає
      </Text>
    );
  }

  return (
    <ScrollArea.Autosize mah={maxHeight} type="auto">
      <Table striped stickyHeader>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Дата</Table.Th>
            {withProduct && <Table.Th>Товар</Table.Th>}
            <Table.Th>Операція</Table.Th>
            <Table.Th ta="right">Кількість</Table.Th>
            {showCost && <Table.Th ta="right">Собівартість</Table.Th>}
            <Table.Th>Коментар</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {movements.map((movement) => {
            const info = movementTypeInfo(movement.type);
            return (
              <Table.Tr key={movement.id}>
                <Table.Td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(movement.createdAt)}</Table.Td>
                {withProduct && (
                  <Table.Td>
                    {movement.product?.name}{' '}
                    <Text span c="dimmed" ff="monospace">
                      {movement.product?.sku}
                    </Text>
                  </Table.Td>
                )}
                <Table.Td>
                  <Badge color={info.color} variant="light">
                    {info.label}
                  </Badge>
                </Table.Td>
                <Table.Td ta="right" fw={600} c={movement.quantity < 0 ? 'red' : 'green'}>
                  {formatQuantityChange(movement.quantity)}
                </Table.Td>
                {showCost && (
                  <Table.Td ta="right">
                    {movement.unitCost === null || movement.unitCost === undefined
                      ? '—'
                      : formatMoney(movement.unitCost)}
                  </Table.Td>
                )}
                <Table.Td c="dimmed">{movementComment(movement)}</Table.Td>
              </Table.Tr>
            );
          })}
        </Table.Tbody>
      </Table>
    </ScrollArea.Autosize>
  );
};
