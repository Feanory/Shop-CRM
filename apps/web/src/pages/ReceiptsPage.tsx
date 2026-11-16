import type { Product, Receipt, ReceiptStatus, ReceiptSummary } from '@crm/shared';
import { Badge, Button, Group, LoadingOverlay, Modal, Paper, Select, Stack, Title } from '@mantine/core';
import { useDebouncedValue, useDisclosure } from '@mantine/hooks';
import { IconArrowLeft, IconPlus } from '@tabler/icons-react';
import { useState } from 'react';
import { createProduct, getProductByBarcode, getProductFilterOptions, getProducts } from '../api/products';
import { createReceipt, deleteReceipt, getReceipt, getReceipts, postReceipt, updateReceipt } from '../api/receipts';
import { getSuppliers } from '../api/suppliers';
import { ProductForm } from '../components/ProductForm';
import { ReceiptEditor } from '../components/ReceiptEditor';
import { ReceiptsTable } from '../components/ReceiptsTable';
import { TablePager } from '../components/TablePager';
import { useLoad } from '../hooks/useLoad';
import type { NewProduct } from '../types/product';
import type { ReceiptDraft } from '../types/receipt';
import { confirmAction } from '../utils/confirm';
import { formatMoney } from '../utils/money';
import { notifyError, notifySuccess } from '../utils/notify';
import { addLine, draftProblem, draftTotal, emptyReceiptDraft, receiptToDraft, toSaveRequest } from '../utils/receiptDraft';
import { receiptStatusColor, receiptStatusLabel, receiptStatusOptions } from '../utils/receiptStatus';

/** Wait this long after the last keystroke before searching. */
const SEARCH_DELAY_MS = 300;
const SEARCH_RESULTS = 8;
const DEFAULT_PAGE_SIZE = 50;

/** The receipt shown in the editor. id is null until the draft is saved for the first time. */
interface OpenedReceipt {
  id: number | null;
  status: ReceiptStatus;
  draft: ReceiptDraft;
}

const newReceipt: OpenedReceipt = { id: null, status: 'DRAFT', draft: emptyReceiptDraft };

const toOpened = (receipt: Receipt): OpenedReceipt => ({
  id: receipt.id,
  status: receipt.status,
  draft: receiptToDraft(receipt),
});

/** Goods receipts (прихід): the list of documents, and the editor of one of them. */
export const ReceiptsPage = () => {
  const [status, setStatus] = useState<ReceiptStatus | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  /** Bumped to reload the list after a change. */
  const [reloadKey, setReloadKey] = useState(0);
  const [opened, setOpened] = useState<OpenedReceipt | null>(null);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebouncedValue(search, SEARCH_DELAY_MS);
  const [productOpened, productModal] = useDisclosure(false);

  const list = useLoad(
    () => getReceipts({ status: status ?? undefined, page, pageSize }),
    [status, page, pageSize, reloadKey],
  );
  const suppliers = useLoad(() => getSuppliers('all'), []);
  const filterOptions = useLoad(getProductFilterOptions, []);
  const found = useLoad(() => {
    const text = debouncedSearch.trim();
    if (!text) {
      return Promise.resolve(null);
    }
    return getProducts({ q: text, pageSize: SEARCH_RESULTS });
  }, [debouncedSearch]);

  const reloadList = () => setReloadKey((key) => key + 1);

  const closeEditor = () => {
    setOpened(null);
    setSearch('');
  };

  const handleStatusChange = (value: string | null) => {
    setStatus(value as ReceiptStatus | null);
    setPage(1);
  };

  const handlePageSizeChange = (value: number) => {
    setPageSize(value);
    setPage(1);
  };

  const handleOpen = async (summary: ReceiptSummary) => {
    try {
      setOpened(toOpened(await getReceipt(summary.id)));
    } catch (error) {
      notifyError(error);
    }
  };

  const handleDraftChange = (draft: ReceiptDraft) => {
    setOpened((current) => (current ? { ...current, draft } : current));
  };

  const addProduct = (product: Product) => {
    setOpened((current) => {
      if (!current) {
        return current;
      }
      return { ...current, draft: { ...current.draft, lines: addLine(current.draft.lines, product) } };
    });
  };

  const handleScan = async (barcode: string) => {
    try {
      addProduct(await getProductByBarcode(barcode));
    } catch (error) {
      notifyError(error);
    }
  };

  const handleCreateProduct = async (product: NewProduct): Promise<boolean> => {
    try {
      addProduct(await createProduct(product));
      notifySuccess(`Товар «${product.name}» додано в накладну`);
      productModal.close();
      return true;
    } catch (error) {
      notifyError(error);
      return false;
    }
  };

  /** Creates the draft on the first save, replaces it on the next ones. */
  const saveDraft = (receipt: OpenedReceipt): Promise<Receipt> => {
    const body = toSaveRequest(receipt.draft);
    if (receipt.id === null) {
      return createReceipt(body);
    }
    return updateReceipt(receipt.id, body);
  };

  const handleSave = async () => {
    if (!opened) {
      return;
    }
    const problem = draftProblem(opened.draft);
    if (problem) {
      notifyError(problem);
      return;
    }
    setBusy(true);
    try {
      setOpened(toOpened(await saveDraft(opened)));
      notifySuccess('Чернетку збережено');
      reloadList();
    } catch (error) {
      notifyError(error);
    } finally {
      setBusy(false);
    }
  };

  const handlePost = async () => {
    if (!opened) {
      return;
    }
    if (opened.draft.lines.length === 0) {
      notifyError('Додайте хоча б один товар');
      return;
    }
    const problem = draftProblem(opened.draft);
    if (problem) {
      notifyError(problem);
      return;
    }
    const confirmed = await confirmAction({
      title: 'Провести накладну?',
      message: `Позицій: ${opened.draft.lines.length}, сума ${formatMoney(draftTotal(opened.draft.lines))}. Залишки та закупівельні ціни зміняться; проведену накладну не можна редагувати.`,
      confirmLabel: 'Провести',
    });
    if (!confirmed) {
      return;
    }
    setBusy(true);
    try {
      // Save first, so the receipt is posted exactly as it is on the screen.
      const saved = await saveDraft(opened);
      setOpened(toOpened(saved));
      setOpened(toOpened(await postReceipt(saved.id)));
      notifySuccess(`Накладну №${saved.id} проведено`);
    } catch (error) {
      notifyError(error);
    } finally {
      setBusy(false);
      reloadList();
    }
  };

  const handleDelete = async () => {
    if (!opened) {
      return;
    }
    const confirmed = await confirmAction({
      title: 'Видалити чернетку?',
      message: 'Накладна ще не проведена, залишки не зміняться.',
      confirmLabel: 'Видалити',
      danger: true,
    });
    if (!confirmed) {
      return;
    }
    try {
      if (opened.id !== null) {
        await deleteReceipt(opened.id);
      }
      notifySuccess('Чернетку видалено');
      closeEditor();
      reloadList();
    } catch (error) {
      notifyError(error);
    }
  };

  if (opened) {
    const isDraft = opened.status === 'DRAFT';
    // Archived suppliers are offered only when this receipt already uses one.
    const supplierChoices = (suppliers.data ?? []).filter(
      (supplier) => supplier.isActive || supplier.id === opened.draft.supplierId,
    );
    const brandNames = (filterOptions.data?.brands ?? []).map((option) => option.value);
    const categoryNames = (filterOptions.data?.categories ?? []).map((option) => option.value);

    return (
      <Stack>
        <Group justify="space-between">
          <Group gap="sm">
            <Button variant="subtle" leftSection={<IconArrowLeft size={18} />} onClick={closeEditor}>
              До списку
            </Button>
            <Title order={2}>{opened.id === null ? 'Нова накладна' : `Накладна №${opened.id}`}</Title>
            <Badge color={receiptStatusColor(opened.status)} variant="light" size="lg">
              {receiptStatusLabel(opened.status)}
            </Badge>
          </Group>
          {isDraft && (
            <Group gap="sm">
              <Button variant="subtle" color="red" onClick={handleDelete} disabled={busy}>
                Видалити
              </Button>
              <Button variant="default" onClick={handleSave} loading={busy}>
                Зберегти чернетку
              </Button>
              <Button onClick={handlePost} loading={busy}>
                Провести
              </Button>
            </Group>
          )}
        </Group>

        <Paper withBorder p="md" radius="md">
          <ReceiptEditor
            draft={opened.draft}
            onChange={handleDraftChange}
            suppliers={supplierChoices}
            readOnly={!isDraft}
            onScan={handleScan}
            search={search}
            onSearchChange={setSearch}
            searchResults={search.trim() ? (found.data?.items ?? []) : []}
            searchLoading={found.loading}
            onNewProduct={productModal.open}
          />
        </Paper>

        <Modal opened={productOpened} onClose={productModal.close} title="Новий товар" size="xl">
          <ProductForm onSubmit={handleCreateProduct} brands={brandNames} categories={categoryNames} />
        </Modal>
      </Stack>
    );
  }

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>Прихід</Title>
        <Group gap="sm">
          <Select
            w={180}
            aria-label="Статус"
            placeholder="Усі накладні"
            data={receiptStatusOptions}
            value={status}
            onChange={handleStatusChange}
            clearable
          />
          <Button leftSection={<IconPlus size={18} />} onClick={() => setOpened(newReceipt)}>
            Нова накладна
          </Button>
        </Group>
      </Group>

      <Paper withBorder p="md" radius="md" pos="relative" mih={160}>
        <LoadingOverlay visible={list.loading} overlayProps={{ blur: 1 }} />
        {list.data && (
          <Stack>
            <ReceiptsTable receipts={list.data.items} onOpen={handleOpen} />
            <TablePager
              page={page}
              pageSize={pageSize}
              total={list.data.total}
              onPageChange={setPage}
              onPageSizeChange={handlePageSizeChange}
            />
          </Stack>
        )}
      </Paper>
    </Stack>
  );
};
