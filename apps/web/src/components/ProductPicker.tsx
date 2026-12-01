import type { Product } from '@crm/shared';
import { Loader, NavLink, Paper, Stack, Text, TextInput } from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';
import { formatMoney } from '../utils/money';

interface ProductPickerProps {
  search: string;
  onSearchChange: (search: string) => void;
  /** Products found for the current search text. */
  results: Product[];
  loading?: boolean;
  onPick: (product: Product) => void;
  /** Blind stocktake: do not show how many units the system expects. */
  hideStock?: boolean;
  /** Show the purchase price (owners only). */
  showCost?: boolean;
}

const productDetails = (product: Product, hideStock: boolean): string => {
  if (hideStock) {
    return product.sku;
  }
  return `${product.sku} · залишок ${product.stock}`;
};

/** Finds a product by name or article for when there is no barcode to scan. */
export const ProductPicker = ({
  search,
  onSearchChange,
  results,
  loading = false,
  onPick,
  hideStock = false,
  showCost = true,
}: ProductPickerProps) => {
  const showPrice = showCost && !hideStock;
  const nothingFound = search.trim() !== '' && !loading && results.length === 0;

  return (
    <Stack gap="xs">
      <TextInput
        aria-label="Пошук товару"
        placeholder="Або знайдіть за назвою чи артикулом"
        leftSection={<IconSearch size={18} />}
        rightSection={loading ? <Loader size="xs" /> : null}
        value={search}
        onChange={(event) => onSearchChange(event.currentTarget.value)}
      />
      {results.length > 0 && (
        <Paper withBorder radius="md">
          {results.map((product) => (
            <NavLink
              key={product.id}
              label={product.name}
              description={productDetails(product, hideStock)}
              rightSection={
                showPrice && product.purchasePrice !== undefined ? (
                  <Text size="sm">{formatMoney(product.purchasePrice)}</Text>
                ) : null
              }
              onClick={() => onPick(product)}
            />
          ))}
        </Paper>
      )}
      {nothingFound && (
        <Text size="sm" c="dimmed">
          Нічого не знайдено
        </Text>
      )}
    </Stack>
  );
};
