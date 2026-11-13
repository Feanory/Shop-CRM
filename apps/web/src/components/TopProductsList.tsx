import { Table, Text } from '@mantine/core';
import type { TopProduct } from '../types/reports';

interface TopProductsListProps {
  products: TopProduct[];
}

export const TopProductsList = ({ products }: TopProductsListProps) => {
  if (products.length === 0) {
    return <Text c="dimmed">За цей період продажів не було</Text>;
  }

  return (
    <Table>
      <Table.Tbody>
        {products.map((product, index) => (
          <Table.Tr key={product.productId}>
            <Table.Td w={32}>{index + 1}.</Table.Td>
            <Table.Td>{product.name}</Table.Td>
            <Table.Td ta="right">{product.quantity} шт.</Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
};
