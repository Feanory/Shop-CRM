import type { Page, Product, ProductFilterOptions, StockMovement } from '@crm/shared';
import { Badge, Button, Group, LoadingOverlay, Modal, Paper, Skeleton, Stack, Title } from '@mantine/core';
import { useDebouncedValue, useDisclosure } from '@mantine/hooks';
import { IconPlus } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import {
  countProduct,
  createProduct,
  getProduct,
  getProductFilterOptions,
  getProductMovements,
  getProducts,
  receiveProduct,
  updateProduct,
  writeOffProduct,
} from '../api/products';
import { useCurrentUser } from '../auth/CurrentUserContext';
import { ProductCard } from '../components/ProductCard';
import { emptyProductFilters, ProductFilters, type ProductFilterValues } from '../components/ProductFilters';
import { ProductForm } from '../components/ProductForm';
import { ProductsTable, type ProductSort } from '../components/ProductsTable';
import { TablePager } from '../components/TablePager';
import type { NewProduct, StockOperation, StockOperationValues } from '../types/product';
import { confirmAction } from '../utils/confirm';
import { notifyError, notifySuccess } from '../utils/notify';

/** Wait this long after the last keystroke before searching. */
const SEARCH_DELAY_MS = 300;
const DEFAULT_PAGE_SIZE = 50;

const emptyOptions: ProductFilterOptions = { brands: [], categories: [] };

/** Runs one stock operation against the API. */
const runStockOperation = (product: Product, operation: StockOperation, values: StockOperationValues) => {
  if (operation === 'receipt') {
    return receiveProduct(product.id, values.quantity, values.unitCost, values.note || undefined);
  }
  if (operation === 'writeOff') {
    return writeOffProduct(product.id, values.quantity, values.note);
  }
  return countProduct(product.id, values.quantity, values.note || undefined);
};

const successMessages: Record<StockOperation, string> = {
  receipt: 'Прихід оприбутковано',
  writeOff: 'Товар списано',
  inventory: 'Залишок оновлено',
};

export const ProductsPage = () => {
  const showCost = useCurrentUser().role === 'OWNER';
  const [filters, setFilters] = useState<ProductFilterValues>(emptyProductFilters);
  const [debouncedSearch] = useDebouncedValue(filters.q, SEARCH_DELAY_MS);
  const [sort, setSort] = useState<ProductSort>({ field: 'name', order: 'asc' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [list, setList] = useState<Page<Product> | null>(null);
  const [loading, setLoading] = useState(true);
  /** Bumped to reload the list after a change. */
  const [reloadKey, setReloadKey] = useState(0);
  const [options, setOptions] = useState<ProductFilterOptions>(emptyOptions);
  const [createOpened, createModal] = useDisclosure(false);
  const [selected, setSelected] = useState<Product | null>(null);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [movementsLoading, setMovementsLoading] = useState(false);

  useEffect(() => {
    let current = true;
    setLoading(true);
    getProducts({
      q: debouncedSearch,
      brand: filters.brand ?? undefined,
      category: filters.category ?? undefined,
      stock: filters.stock,
      status: filters.status,
      sort: sort.field,
      order: sort.order,
      page,
      pageSize,
    })
      .then((result) => {
        // Ignore answers to requests the user has already moved past.
        if (current) {
          setList(result);
        }
      })
      .catch(notifyError)
      .finally(() => {
        if (current) {
          setLoading(false);
        }
      });
    return () => {
      current = false;
    };
  }, [
    debouncedSearch,
    filters.brand,
    filters.category,
    filters.stock,
    filters.status,
    sort,
    page,
    pageSize,
    reloadKey,
  ]);

  const loadOptions = () => {
    getProductFilterOptions().then(setOptions).catch(notifyError);
  };

  useEffect(loadOptions, []);

  const reloadList = () => setReloadKey((key) => key + 1);

  const loadMovements = async (productId: number) => {
    setMovementsLoading(true);
    try {
      setMovements(await getProductMovements(productId));
    } catch (error) {
      notifyError(error);
    } finally {
      setMovementsLoading(false);
    }
  };

  const handleFiltersChange = (values: ProductFilterValues) => {
    setFilters(values);
    setPage(1);
  };

  const handleSortChange = (value: ProductSort) => {
    setSort(value);
    setPage(1);
  };

  const handlePageSizeChange = (value: number) => {
    setPageSize(value);
    setPage(1);
  };

  const handleOpen = (product: Product) => {
    setSelected(product);
    setMovements([]);
    loadMovements(product.id);
  };

  const handleCreate = async (product: NewProduct): Promise<boolean> => {
    try {
      await createProduct(product);
      notifySuccess(`Товар «${product.name}» додано`);
      createModal.close();
      reloadList();
      loadOptions();
      return true;
    } catch (error) {
      notifyError(error);
      return false;
    }
  };

  const handleSave = async (changes: NewProduct): Promise<boolean> => {
    if (!selected) {
      return false;
    }
    try {
      setSelected(await updateProduct(selected.id, changes));
      notifySuccess('Зміни збережено');
      reloadList();
      loadOptions();
      return true;
    } catch (error) {
      notifyError(error);
      return false;
    }
  };

  const handleStockOperation = async (operation: StockOperation, values: StockOperationValues): Promise<boolean> => {
    if (!selected) {
      return false;
    }
    if (operation === 'writeOff') {
      const confirmed = await confirmAction({
        title: 'Списати товар?',
        message: `${selected.name}: ${values.quantity} шт. (${values.note})`,
        confirmLabel: 'Списати',
        danger: true,
      });
      if (!confirmed) {
        return false;
      }
    }
    try {
      await runStockOperation(selected, operation, values);
      setSelected(await getProduct(selected.id));
      notifySuccess(successMessages[operation]);
      reloadList();
      loadMovements(selected.id);
      return true;
    } catch (error) {
      notifyError(error);
      return false;
    }
  };

  const handleArchiveToggle = async () => {
    if (!selected) {
      return;
    }
    const archive = selected.isActive;
    if (archive) {
      const confirmed = await confirmAction({
        title: 'Перенести в архів?',
        message: `«${selected.name}» зникне зі списку і з каси. Історія руху збережеться, товар можна повернути.`,
        confirmLabel: 'В архів',
        danger: true,
      });
      if (!confirmed) {
        return;
      }
    }
    try {
      setSelected(await updateProduct(selected.id, { isActive: !archive }));
      notifySuccess(archive ? 'Товар перенесено в архів' : 'Товар повернуто з архіву');
      reloadList();
      loadOptions();
    } catch (error) {
      notifyError(error);
    }
  };

  const brandNames = options.brands.map((option) => option.value);
  const categoryNames = options.categories.map((option) => option.value);

  return (
    <Stack>
      <Group justify="space-between">
        <Group gap="sm">
          <Title order={2}>Товари</Title>
          {list && (
            <Badge variant="light" size="lg">
              {list.total}
            </Badge>
          )}
        </Group>
        <Button leftSection={<IconPlus size={18} />} onClick={createModal.open}>
          Новий товар
        </Button>
      </Group>

      <ProductFilters values={filters} options={options} onChange={handleFiltersChange} />

      <Paper withBorder p="md" radius="md" pos="relative">
        <LoadingOverlay visible={loading && list !== null} overlayProps={{ blur: 1 }} />
        {list === null ? (
          <Stack gap="xs" aria-label="Завантаження">
            {Array.from({ length: 8 }, (_, index) => (
              <Skeleton key={index} h={36} />
            ))}
          </Stack>
        ) : (
          <Stack>
            <ProductsTable
              products={list.items}
              sort={sort}
              onSortChange={handleSortChange}
              onOpen={handleOpen}
              showCost={showCost}
            />
            <TablePager
              page={page}
              pageSize={pageSize}
              total={list.total}
              onPageChange={setPage}
              onPageSizeChange={handlePageSizeChange}
            />
          </Stack>
        )}
      </Paper>

      <Modal opened={createOpened} onClose={createModal.close} title="Новий товар" size="xl">
        <ProductForm onSubmit={handleCreate} brands={brandNames} categories={categoryNames} showCost={showCost} />
      </Modal>

      <Modal opened={selected !== null} onClose={() => setSelected(null)} title={selected?.name} size="xl">
        {selected && (
          <ProductCard
            product={selected}
            movements={movements}
            movementsLoading={movementsLoading}
            brands={brandNames}
            categories={categoryNames}
            showCost={showCost}
            onSave={handleSave}
            onStockOperation={handleStockOperation}
            onArchiveToggle={handleArchiveToggle}
          />
        )}
      </Modal>
    </Stack>
  );
};
