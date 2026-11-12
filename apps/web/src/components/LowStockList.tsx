import { Badge, Table, Text } from '@mantine/core';
import type { LowStockItem } from '../types/reports';

interface LowStockListProps {
  items: LowStockItem[];
}

export const LowStockList = ({ items }: LowStockListProps) => {
  if (items.length === 0) {
    return <Text c="dimmed">Усього достатньо</Text>;
  }

  return (
    <Table>
      <Table.Tbody>
        {items.map((item) => (
          <Table.Tr key={item.id}>
            <Table.Td>{item.name}</Table.Td>
            <Table.Td ta="right">
              <Badge color="red" variant="light">
                {item.stock} (мін. {item.minStock})
              </Badge>
            </Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
};
