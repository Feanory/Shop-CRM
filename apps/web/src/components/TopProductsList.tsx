import { Table, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import type { TopProduct } from '../types/reports';

interface TopProductsListProps {
  products: TopProduct[];
}

export const TopProductsList = ({ products }: TopProductsListProps) => {
  const { t } = useTranslation();

  if (products.length === 0) {
    return <Text c="dimmed">{t('reports.noSales')}</Text>;
  }

  return (
    <Table>
      <Table.Tbody>
        {products.map((product, index) => (
          <Table.Tr key={product.productId}>
            <Table.Td w={32}>{index + 1}.</Table.Td>
            <Table.Td>{product.name}</Table.Td>
            <Table.Td ta="right">{t('products.pcs', { quantity: product.quantity })}</Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
};
