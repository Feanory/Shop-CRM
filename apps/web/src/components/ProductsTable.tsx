import type { Product } from '@crm/shared';
import { Badge, Table, Text } from '@mantine/core';
import { formatMoney } from '../utils/money';

interface ProductsTableProps {
  products: Product[];
}

const isLowStock = (product: Product): boolean => product.stock <= product.minStock;

/** Product list. Stock at or below the minimum is shown in red. */
export const ProductsTable = ({ products }: ProductsTableProps) => {
  if (products.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl">
        Товарів не знайдено
      </Text>
    );
  }

  return (
    <Table striped highlightOnHover>
      <Table.Thead>
        <Table.Tr>
          <Table.Th>Артикул</Table.Th>
          <Table.Th>Назва</Table.Th>
          <Table.Th>Бренд</Table.Th>
          <Table.Th>Ноти</Table.Th>
          <Table.Th ta="right">Ціна</Table.Th>
          <Table.Th ta="right">Залишок</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {products.map((product) => (
          <Table.Tr key={product.id}>
            <Table.Td>{product.sku}</Table.Td>
            <Table.Td>{product.name}</Table.Td>
            <Table.Td>{product.brand}</Table.Td>
            <Table.Td>{product.scentNotes.join(', ')}</Table.Td>
            <Table.Td ta="right">{formatMoney(product.retailPrice)}</Table.Td>
            <Table.Td ta="right">
              <Badge
                color={isLowStock(product) ? 'red' : 'gray'}
                variant="light"
                title={isLowStock(product) ? 'Мало на складі' : undefined}
              >
                {product.stock}
              </Badge>
            </Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
};
