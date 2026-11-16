import type { FilterOption, ProductFilterOptions, ProductStatus, StockFilter } from '@crm/shared';
import { Button, Group, SegmentedControl, Select, TextInput } from '@mantine/core';
import { IconFilterOff, IconSearch } from '@tabler/icons-react';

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

const stockOptions: { value: StockFilter; label: string }[] = [
  { value: 'all', label: 'Усі' },
  { value: 'in', label: 'В наявності' },
  { value: 'low', label: 'Мало' },
  { value: 'out', label: 'Немає' },
];

const statusOptions: { value: ProductStatus; label: string }[] = [
  { value: 'active', label: 'Активні' },
  { value: 'archived', label: 'Архів' },
];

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
  const change = (patch: Partial<ProductFilterValues>) => onChange({ ...values, ...patch });

  return (
    <Group align="flex-end" gap="sm">
      <TextInput
        flex={1}
        miw={240}
        leftSection={<IconSearch size={18} />}
        placeholder="Пошук: назва, бренд, артикул, штрихкод"
        aria-label="Пошук"
        value={values.q}
        onChange={(event) => change({ q: event.currentTarget.value })}
      />
      <Select
        w={{ base: '100%', sm: 200 }}
        placeholder="Бренд"
        aria-label="Бренд"
        data={toSelectData(options.brands)}
        value={values.brand}
        onChange={(brand) => change({ brand })}
        searchable
        clearable
        nothingFoundMessage="Не знайдено"
      />
      <Select
        w={{ base: '100%', sm: 200 }}
        placeholder="Категорія"
        aria-label="Категорія"
        data={toSelectData(options.categories)}
        value={values.category}
        onChange={(category) => change({ category })}
        searchable
        clearable
        nothingFoundMessage="Не знайдено"
      />
      <SegmentedControl
        aria-label="Залишок"
        data={stockOptions}
        value={values.stock}
        onChange={(stock) => change({ stock: stock as StockFilter })}
      />
      <SegmentedControl
        aria-label="Статус"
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
          Скинути
        </Button>
      )}
    </Group>
  );
};
