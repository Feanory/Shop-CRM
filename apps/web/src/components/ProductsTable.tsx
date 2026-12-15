import type { Product, ProductSortField, SortOrder } from '@crm/shared';
import { Badge, Group, ScrollArea, Table, Text, UnstyledButton } from '@mantine/core';
import { IconChevronDown, IconChevronUp, IconSelector } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../hooks/useFormat';

export interface ProductSort {
  field: ProductSortField;
  order: SortOrder;
}

interface ProductsTableProps {
  products: Product[];
  sort: ProductSort;
  onSortChange: (sort: ProductSort) => void;
  onOpen: (product: Product) => void;
  /** Show the purchase price column (owners only). */
  showCost?: boolean;
}

interface SortableHeaderProps {
  field: ProductSortField;
  sort: ProductSort;
  onSortChange: (sort: ProductSort) => void;
  alignRight?: boolean;
  children: ReactNode;
}

const stockColor = (product: Product): string => {
  if (product.stock <= 0) {
    return 'red';
  }
  if (product.stock <= product.minStock) {
    return 'orange';
  }
  return 'gray';
};

const sortIcon = (active: boolean, order: SortOrder) => {
  if (!active) {
    return <IconSelector size={16} />;
  }
  if (order === 'asc') {
    return <IconChevronUp size={16} />;
  }
  return <IconChevronDown size={16} />;
};

/** Column header that sorts by its field; a second click flips the direction. */
const SortableHeader = ({ field, sort, onSortChange, alignRight, children }: SortableHeaderProps) => {
  const active = sort.field === field;

  const handleClick = () => {
    if (active && sort.order === 'asc') {
      onSortChange({ field, order: 'desc' });
    } else {
      onSortChange({ field, order: 'asc' });
    }
  };

  let ariaSort: 'ascending' | 'descending' | 'none' = 'none';
  if (active) {
    ariaSort = sort.order === 'asc' ? 'ascending' : 'descending';
  }

  return (
    <Table.Th aria-sort={ariaSort}>
      <UnstyledButton onClick={handleClick} w="100%">
        <Group gap={4} justify={alignRight ? 'flex-end' : 'flex-start'} wrap="nowrap">
          <Text fw={700} fz="md">
            {children}
          </Text>
          {sortIcon(active, sort.order)}
        </Group>
      </UnstyledButton>
    </Table.Th>
  );
};

/** Product list with sortable columns. Click a row to open the product card. */
export const ProductsTable = ({ products, sort, onSortChange, onOpen, showCost = true }: ProductsTableProps) => {
  const { t } = useTranslation();
  const { formatMoney } = useFormat();

  if (products.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl">
        {t('products.table.empty')}
      </Text>
    );
  }

  const header = { sort, onSortChange };

  return (
    <ScrollArea.Autosize mah="calc(100dvh - 330px)" mih={300} type="auto">
      <Table striped highlightOnHover stickyHeader miw={900}>
        <Table.Thead>
          <Table.Tr>
            <SortableHeader field="sku" {...header}>
              {t('products.table.sku')}
            </SortableHeader>
            <SortableHeader field="name" {...header}>
              {t('products.table.name')}
            </SortableHeader>
            <SortableHeader field="brand" {...header}>
              {t('products.table.brand')}
            </SortableHeader>
            <SortableHeader field="category" {...header}>
              {t('products.table.category')}
            </SortableHeader>
            {showCost && (
              <SortableHeader field="purchasePrice" alignRight {...header}>
                {t('products.table.cost')}
              </SortableHeader>
            )}
            <SortableHeader field="retailPrice" alignRight {...header}>
              {t('products.table.price')}
            </SortableHeader>
            <SortableHeader field="stock" alignRight {...header}>
              {t('products.table.stock')}
            </SortableHeader>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {products.map((product) => (
            <Table.Tr key={product.id} onClick={() => onOpen(product)} style={{ cursor: 'pointer' }}>
              <Table.Td ff="monospace">{product.sku}</Table.Td>
              <Table.Td>{product.name}</Table.Td>
              <Table.Td>{product.brand}</Table.Td>
              <Table.Td c="dimmed">{product.category}</Table.Td>
              {showCost && (
                <Table.Td ta="right" c="dimmed" style={{ whiteSpace: 'nowrap' }}>
                  {product.purchasePrice === undefined ? '' : formatMoney(product.purchasePrice)}
                </Table.Td>
              )}
              <Table.Td ta="right" fw={500} style={{ whiteSpace: 'nowrap' }}>
                {formatMoney(product.retailPrice)}
              </Table.Td>
              <Table.Td ta="right">
                <Badge color={stockColor(product)} variant="light">
                  {product.stock}
                </Badge>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </ScrollArea.Autosize>
  );
};
