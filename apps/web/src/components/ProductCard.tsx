import type { Product, StockMovement } from '@crm/shared';
import { Badge, Button, Group, LoadingOverlay, Paper, SimpleGrid, Stack, Tabs, Text } from '@mantine/core';
import {
  IconArchive,
  IconArchiveOff,
  IconClipboardCheck,
  IconEdit,
  IconHistory,
  IconPackageExport,
  IconPackageImport,
} from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../hooks/useFormat';
import { useIsCompact } from '../hooks/useIsCompact';
import { COMPACT_TABS } from '../theme';
import type { NewProduct, StockOperation, StockOperationValues } from '../types/product';
import { productToFormValues } from '../utils/productForm';
import { MovementsTable } from './MovementsTable';
import { ProductForm } from './ProductForm';
import { StockOperationForm } from './StockOperationForm';

interface ProductCardProps {
  product: Product;
  movements: StockMovement[];
  movementsLoading: boolean;
  brands: string[];
  categories: string[];
  onSave: (changes: NewProduct) => Promise<boolean>;
  onStockOperation: (operation: StockOperation, values: StockOperationValues) => Promise<boolean>;
  onArchiveToggle: () => void;
  /** Show purchase price, markup and receipt/inventory tabs. Off for sellers. */
  showCost?: boolean;
}

interface StatProps {
  label: string;
  value: string;
  color?: string;
}

const Stat = ({ label, value, color }: StatProps) => (
  <Paper withBorder p="xs" radius="md" aria-label={label}>
    <Text size="sm" c="dimmed" fw={500}>
      {label}
    </Text>
    <Text fz="lg" fw={700} c={color}>
      {value}
    </Text>
  </Paper>
);

const stockColor = (product: Product): string | undefined => {
  if (product.stock <= 0) {
    return 'red';
  }
  if (product.stock <= product.minStock) {
    return 'orange';
  }
  return undefined;
};

/** Everything about one product: key numbers, edit form, stock operations and history. */
export const ProductCard = ({
  product,
  movements,
  movementsLoading,
  brands,
  categories,
  onSave,
  onStockOperation,
  onArchiveToggle,
  showCost = true,
}: ProductCardProps) => {
  const { t } = useTranslation();
  const { formatMoney, formatMarkup } = useFormat();
  const isCompact = useIsCompact();

  const operationForm = (operation: StockOperation) => (
    <StockOperationForm
      key={`${operation}-${product.stock}`}
      operation={operation}
      product={product}
      onSubmit={(values) => onStockOperation(operation, values)}
    />
  );

  return (
    <Stack>
      <Group gap="xs">
        {product.brand && <Badge variant="light">{product.brand}</Badge>}
        {product.category && (
          <Badge variant="outline" color="gray">
            {product.category}
          </Badge>
        )}
        {!product.isActive && <Badge color="gray">{t('products.card.archivedBadge')}</Badge>}
        <Text c="dimmed" ff="monospace">
          {product.sku}
          {product.barcode && ` · ${product.barcode}`}
        </Text>
      </Group>

      <SimpleGrid cols={{ base: 2, sm: 4 }}>
        <Stat
          label={t('products.card.stock')}
          value={t('products.pcs', { quantity: product.stock })}
          color={stockColor(product)}
        />
        <Stat label={t('products.card.retail')} value={formatMoney(product.retailPrice)} />
        {showCost && <Stat label={t('products.card.cost')} value={formatMoney(product.purchasePrice ?? 0)} />}
        {showCost && (
          <Stat label={t('products.card.markup')} value={formatMarkup(product.retailPrice, product.purchasePrice)} />
        )}
      </SimpleGrid>

      <Tabs defaultValue="edit" keepMounted={false} styles={isCompact ? COMPACT_TABS : undefined}>
        <Tabs.List>
          <Tabs.Tab value="edit" leftSection={<IconEdit size={16} />}>
            {t('products.card.details')}
          </Tabs.Tab>
          {showCost && (
            <Tabs.Tab value="receipt" leftSection={<IconPackageImport size={16} />}>
              {t('products.card.receive')}
            </Tabs.Tab>
          )}
          <Tabs.Tab value="writeOff" leftSection={<IconPackageExport size={16} />}>
            {t('products.card.writeOff')}
          </Tabs.Tab>
          {showCost && (
            <Tabs.Tab value="inventory" leftSection={<IconClipboardCheck size={16} />}>
              {t('products.card.stockCount')}
            </Tabs.Tab>
          )}
          <Tabs.Tab value="history" leftSection={<IconHistory size={16} />}>
            {t('products.card.history')}
          </Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="edit" pt="md">
          <ProductForm
            initialValues={productToFormValues(product)}
            submitLabel={t('products.card.saveChanges')}
            resetOnSuccess={false}
            brands={brands}
            categories={categories}
            showCost={showCost}
            onSubmit={onSave}
          />
        </Tabs.Panel>
        {showCost && (
          <Tabs.Panel value="receipt" pt="md">
            {operationForm('receipt')}
          </Tabs.Panel>
        )}
        <Tabs.Panel value="writeOff" pt="md">
          {operationForm('writeOff')}
        </Tabs.Panel>
        {showCost && (
          <Tabs.Panel value="inventory" pt="md">
            {operationForm('inventory')}
          </Tabs.Panel>
        )}
        <Tabs.Panel value="history" pt="md" pos="relative" mih={120}>
          <LoadingOverlay visible={movementsLoading} />
          <MovementsTable movements={movements} showCost={showCost} />
        </Tabs.Panel>
      </Tabs>

      <Group justify="flex-end">
        {product.isActive ? (
          <Button variant="subtle" color="gray" leftSection={<IconArchive size={18} />} onClick={onArchiveToggle}>
            {t('products.card.archive')}
          </Button>
        ) : (
          <Button variant="light" leftSection={<IconArchiveOff size={18} />} onClick={onArchiveToggle}>
            {t('products.card.restore')}
          </Button>
        )}
      </Group>
    </Stack>
  );
};
