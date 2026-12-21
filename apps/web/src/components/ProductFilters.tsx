import type { FilterOption, ProductFilterOptions, ProductStatus, StockFilter } from '@crm/shared';
import { Button, Group, SegmentedControl, Select, TextInput } from '@mantine/core';
import { IconFilterOff, IconSearch } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';

export interface ProductFilterValues {
  q: string;
  brand: string | null;
  category: string | null;
  stock: StockFilter;
  status: ProductStatus;
}

export const emptyProductFilters: ProductFilterValues = {
  q: '',
  brand: null,
  category: null,
  stock: 'all',
  status: 'active',
};

interface ProductFiltersProps {
  values: ProductFilterValues;
  options: ProductFilterOptions;
  onChange: (values: ProductFilterValues) => void;
}

const toSelectData = (options: FilterOption[]) =>
  options.map((option) => ({ value: option.value, label: `${option.value} (${option.count})` }));

const hasFilters = (values: ProductFilterValues): boolean =>
  values.q !== '' ||
  values.brand !== null ||
  values.category !== null ||
  values.stock !== 'all' ||
  values.status !== 'active';

/** Search box, brand/category dropdowns and stock/status switches above the product table. */
export const ProductFilters = ({ values, options, onChange }: ProductFiltersProps) => {
  const { t } = useTranslation();
  const change = (patch: Partial<ProductFilterValues>) => onChange({ ...values, ...patch });

  const stockOptions: { value: StockFilter; label: string }[] = [
    { value: 'all', label: t('products.filters.all') },
    { value: 'in', label: t('products.filters.inStock') },
    { value: 'low', label: t('products.filters.low') },
    { value: 'out', label: t('products.filters.out') },
  ];

  const statusOptions: { value: ProductStatus; label: string }[] = [
    { value: 'active', label: t('products.filters.active') },
    { value: 'archived', label: t('products.filters.archived') },
  ];

  return (
    <Group align="flex-end" gap="sm">
      <TextInput
        flex={1}
        miw={{ base: '100%', sm: 240 }}
        leftSection={<IconSearch size={18} />}
        placeholder={t('products.filters.searchPlaceholder')}
        aria-label={t('products.filters.search')}
        value={values.q}
        onChange={(event) => change({ q: event.currentTarget.value })}
      />
      <Select
        w={{ base: 'calc(50% - 6px)', sm: 200 }}
        placeholder={t('products.filters.brand')}
        aria-label={t('products.filters.brand')}
        data={toSelectData(options.brands)}
        value={values.brand}
        onChange={(brand) => change({ brand })}
        searchable
        clearable
        nothingFoundMessage={t('products.filters.nothingFound')}
      />
      <Select
        w={{ base: 'calc(50% - 6px)', sm: 200 }}
        placeholder={t('products.filters.category')}
        aria-label={t('products.filters.category')}
        data={toSelectData(options.categories)}
        value={values.category}
        onChange={(category) => change({ category })}
        searchable
        clearable
        nothingFoundMessage={t('products.filters.nothingFound')}
      />
      <SegmentedControl
        w={{ base: '100%', sm: 'auto' }}
        aria-label={t('products.filters.stock')}
        data={stockOptions}
        value={values.stock}
        onChange={(stock) => change({ stock: stock as StockFilter })}
      />
      <SegmentedControl
        w={{ base: '100%', sm: 'auto' }}
        aria-label={t('products.filters.status')}
        data={statusOptions}
        value={values.status}
        onChange={(status) => change({ status: status as ProductStatus })}
      />
      {hasFilters(values) && (
        <Button
          variant="subtle"
          color="gray"
          leftSection={<IconFilterOff size={18} />}
          onClick={() => onChange(emptyProductFilters)}
        >
          {t('products.filters.reset')}
        </Button>
      )}
    </Group>
  );
};
