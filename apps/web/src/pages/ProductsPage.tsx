import type { Page, Product, ProductFilterOptions, StockMovement } from '@crm/shared';
import { Badge, Button, Group, LoadingOverlay, Modal, Paper, Skeleton, Stack, Title } from '@mantine/core';
import { useDebouncedValue, useDisclosure } from '@mantine/hooks';
import { IconPlus } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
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
import { useLanguage } from '../hooks/useLanguage';
import { useIsCompact } from '../hooks/useIsCompact';
import { ProductCard } from '../components/ProductCard';
import { emptyProductFilters, ProductFilters, type ProductFilterValues } from '../components/ProductFilters';
import { ProductForm } from '../components/ProductForm';
import { ProductsTable, type ProductSort } from '../components/ProductsTable';
import { TablePager } from '../components/TablePager';
import type { NewProduct, StockOperation, StockOperationValues } from '../types/product';
import { confirmAction } from '../utils/confirm';
import { notifyError, notifySuccess } from '../utils/notify';
import { systemNoteText } from '../utils/systemNote';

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

const successKeys = {
  receipt: 'products.received',
  writeOff: 'products.writtenOff',
  inventory: 'products.counted',
} as const satisfies Record<StockOperation, string>;

export const ProductsPage = () => {
  const isCompact = useIsCompact();
  const { t } = useTranslation();
  const { language } = useLanguage();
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
      notifySuccess(t('products.added', { name: product.name }));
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
      notifySuccess(t('products.saved'));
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
        title: t('products.writeOffTitle'),
        message: t('products.writeOffMessage', {
          name: selected.name,
          quantity: values.quantity,
          note: systemNoteText(values.note, 'WRITE_OFF', language),
        }),
        confirmLabel: t('products.writeOffConfirm'),
        danger: true,
      });
      if (!confirmed) {
        return false;
      }
    }
    try {
      await runStockOperation(selected, operation, values);
      setSelected(await getProduct(selected.id));
      notifySuccess(t(successKeys[operation]));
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
        title: t('products.archiveTitle'),
        message: t('products.archiveMessage', { name: selected.name }),
        confirmLabel: t('products.archiveConfirm'),
        danger: true,
      });
      if (!confirmed) {
        return;
      }
    }
    try {
      setSelected(await updateProduct(selected.id, { isActive: !archive }));
      notifySuccess(archive ? t('products.archived') : t('products.restored'));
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
          <Title order={2}>{t('products.title')}</Title>
          {list && (
            <Badge variant="light" size="lg">
              {list.total}
            </Badge>
          )}
        </Group>
        <Button leftSection={<IconPlus size={18} />} onClick={createModal.open}>
          {t('products.newProduct')}
        </Button>
      </Group>

      <ProductFilters values={filters} options={options} onChange={handleFiltersChange} />

      <Paper withBorder p="md" radius="md" pos="relative">
        <LoadingOverlay visible={loading && list !== null} overlayProps={{ blur: 1 }} />
        {list === null ? (
          <Stack gap="xs" aria-label={t('products.loading')}>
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

      <Modal
        opened={createOpened}
        onClose={createModal.close}
        title={t('products.newProduct')}
        size="xl"
        fullScreen={isCompact}
      >
        <ProductForm onSubmit={handleCreate} brands={brandNames} categories={categoryNames} showCost={showCost} />
      </Modal>

      <Modal
        opened={selected !== null}
        onClose={() => setSelected(null)}
        title={selected?.name}
        size="xl"
        fullScreen={isCompact}
      >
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
