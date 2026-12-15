import type { Product } from '@crm/shared';
import { Loader, NavLink, Paper, Stack, Text, TextInput } from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../hooks/useFormat';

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
  /** Which price to show on the right: purchase price (receipts) or retail price (till). */
  price?: 'cost' | 'retail';
  /** Show the brand before the SKU. */
  showBrand?: boolean;
  /** False while the results on screen belong to an older search text. */
  answered?: boolean;
}

const productDetails = (product: Product, hideStock: boolean, showBrand: boolean, inStock: string): string => {
  const parts: string[] = [];
  if (showBrand && product.brand) {
    parts.push(product.brand);
  }
  parts.push(product.sku);
  if (!hideStock) {
    parts.push(inStock);
  }
  return parts.join(' · ');
};

const productPrice = (product: Product, price: 'cost' | 'retail', showCost: boolean): string | undefined => {
  if (price === 'retail') {
    return product.retailPrice;
  }
  if (showCost) {
    return product.purchasePrice;
  }
  return undefined;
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
  price = 'cost',
  showBrand = false,
  answered = true,
}: ProductPickerProps) => {
  const { t } = useTranslation();
  const { formatMoney } = useFormat();
  const nothingFound = answered && search.trim() !== '' && !loading && results.length === 0;

  return (
    <Stack gap="xs">
      <TextInput
        aria-label={t('pos.picker.label')}
        placeholder={t('pos.picker.placeholder')}
        leftSection={<IconSearch size={18} />}
        rightSection={loading ? <Loader size="xs" /> : null}
        value={search}
        onChange={(event) => onSearchChange(event.currentTarget.value)}
      />
      {results.length > 0 && (
        <Paper withBorder radius="md">
          {results.map((product) => {
            const shownPrice = hideStock ? undefined : productPrice(product, price, showCost);
            return (
              <NavLink
                key={product.id}
                label={product.name}
                description={productDetails(
                  product,
                  hideStock,
                  showBrand,
                  t('pos.picker.inStock', { stock: product.stock }),
                )}
                rightSection={shownPrice !== undefined ? <Text size="sm">{formatMoney(shownPrice)}</Text> : null}
                onClick={() => onPick(product)}
              />
            );
          })}
        </Paper>
      )}
      {nothingFound && (
        <Text size="sm" c="dimmed">
          {t('pos.picker.nothingFound')}
        </Text>
      )}
    </Stack>
  );
};
