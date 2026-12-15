import { Badge, Table, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import type { LowStockItem } from '../types/reports';

interface LowStockListProps {
  items: LowStockItem[];
}

export const LowStockList = ({ items }: LowStockListProps) => {
  const { t } = useTranslation();

  if (items.length === 0) {
    return <Text c="dimmed">{t('products.lowStock.empty')}</Text>;
  }

  return (
    <Table>
      <Table.Tbody>
        {items.map((item) => (
          <Table.Tr key={item.id}>
            <Table.Td>{item.name}</Table.Td>
            <Table.Td ta="right">
              <Badge color="red" variant="light">
                {t('products.lowStock.item', { stock: item.stock, min: item.minStock })}
              </Badge>
            </Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
};
