import type { Language, Product, Receipt, ReceiptStatus, ReceiptSummary, RecognizeInvoiceRequest } from '@crm/shared';
import { Badge, Button, Group, LoadingOverlay, Modal, Paper, Select, Stack, Title } from '@mantine/core';
import { useDebouncedValue, useDisclosure } from '@mantine/hooks';
import { IconArrowLeft, IconPlus } from '@tabler/icons-react';
import { useRef, useState } from 'react';
import { createProduct, getProductByBarcode, getProductFilterOptions, getProducts } from '../api/products';
import {
  createReceipt,
  deleteReceipt,
  getReceipt,
  getReceipts,
  postReceipt,
  recognizeInvoice,
  updateReceipt,
} from '../api/receipts';
import { getSuppliers } from '../api/suppliers';
import { ProductForm } from '../components/ProductForm';
import { ReceiptEditor } from '../components/ReceiptEditor';
import { RecognizeInvoiceModal } from '../components/RecognizeInvoiceModal';
import type { RecognizeInvoiceValues } from '../components/RecognizeInvoiceModal';
import { ReceiptsTable } from '../components/ReceiptsTable';
import { TablePager } from '../components/TablePager';
import { useLoad } from '../hooks/useLoad';
import { i18n } from '../i18n';
import type { NewProduct } from '../types/product';
import type { ReceiptDraft } from '../types/receipt';
import { confirmAction } from '../utils/confirm';
import { formatMoney } from '../utils/money';
import { fileToBase64 } from '../utils/fileToBase64';
import { getInvoiceMimeType } from '../utils/invoiceFiles';
import { applyRecognition, confirmPendingLine, hideDifference, removePendingLine } from '../utils/invoiceLines';
import { invoiceWarningText } from '../utils/invoiceWarning';
import { notifyError, notifySuccess, notifyWarning } from '../utils/notify';
import { pendingLineToFormValues, toProductForPendingLine } from '../utils/pendingProduct';
import { emptyProductForm } from '../utils/productForm';
import type { ProductFormValues } from '../utils/productForm';
import {
  addLine,
  draftProblem,
  draftTotal,
  emptyReceiptDraft,
  receiptToDraft,
  toSaveRequest,
} from '../utils/receiptDraft';
import { receiptStatusColor, receiptStatusLabel, receiptStatusOptions } from '../utils/receiptStatus';

/** Wait this long after the last keystroke before searching. */
const SEARCH_DELAY_MS = 300;
const SEARCH_RESULTS = 8;
/** Results in a pending row's search: a scrollable list, so one brand's whole range fits (8 cut some off). */
const PENDING_SEARCH_RESULTS = 30;
const DEFAULT_PAGE_SIZE = 50;

/** The receipt shown in the editor. id is null until the draft is saved for the first time. */
interface OpenedReceipt {
  id: number | null;
  status: ReceiptStatus;
  draft: ReceiptDraft;
}

const PENDING_MESSAGE = 'Підтвердьте товари в рядках, позначених «Перевірте» і «Не знайдено»';

const newReceipt: OpenedReceipt = { id: null, status: 'DRAFT', draft: emptyReceiptDraft };

const toOpened = (receipt: Receipt): OpenedReceipt => ({
  id: receipt.id,
  status: receipt.status,
  draft: receiptToDraft(receipt),
});

/** Goods receipts: the list of documents, and the editor of one of them. */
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
  /** Search text of the "other product" autocomplete in one pending invoice line. */
  const [pendingSearch, setPendingSearch] = useState<{ key: string | null; text: string }>({ key: null, text: '' });
  const [debouncedPendingText] = useDebouncedValue(pendingSearch.text, SEARCH_DELAY_MS);
  const [productOpened, productModal] = useDisclosure(false);
  const [recognizeOpened, recognizeModal] = useDisclosure(false);
  const [recognizing, setRecognizing] = useState(false);
  /** Aborts the running recognition request when the modal is closed. */
  const recognizeController = useRef<AbortController | null>(null);
  /** Brand of the recognized invoice, to prefill new products. */
  const [invoiceBrand, setInvoiceBrand] = useState('');
  /** The pending invoice line the product modal creates a product for; null for a normal new product. */
  const [creatingForKey, setCreatingForKey] = useState<string | null>(null);
  const [productFormKey, setProductFormKey] = useState(0);
  const [productInitialValues, setProductInitialValues] = useState<ProductFormValues>(emptyProductForm);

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
  const foundPending = useLoad(() => {
    const text = debouncedPendingText.trim();
    if (!text) {
      return Promise.resolve(null);
    }
    return getProducts({ q: text, pageSize: PENDING_SEARCH_RESULTS });
  }, [debouncedPendingText]);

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

  const handleDraftChange = (next: ReceiptDraft) => {
    setOpened((current) => {
      if (!current) {
        return current;
      }
      // Only a manual change of the lines hides the rounding difference, not header edits.
      if (next.lines !== current.draft.lines) {
        return { ...current, draft: hideDifference(next) };
      }
      return { ...current, draft: next };
    });
  };

  const changeDraft = (change: (draft: ReceiptDraft) => ReceiptDraft) => {
    setOpened((current) => (current ? { ...current, draft: change(current.draft) } : current));
  };

  const addProduct = (product: Product) => {
    changeDraft((draft) => hideDifference({ ...draft, lines: addLine(draft.lines, product) }));
  };

  const handleRecognizeClose = () => {
    recognizeController.current?.abort();
    recognizeController.current = null;
    setRecognizing(false);
    recognizeModal.close();
  };

  const handleRecognizeSubmit = async (values: RecognizeInvoiceValues, files: File[]) => {
    const controller = new AbortController();
    recognizeController.current = controller;
    setRecognizing(true);
    try {
      const encoded = [];
      for (const file of files) {
        encoded.push({ mimeType: getInvoiceMimeType(file) as string, data: await fileToBase64(file) });
      }
      const body: RecognizeInvoiceRequest = { supplierId: values.supplierId, rate: values.rate, files: encoded };
      if (values.delivery.trim() !== '') {
        body.delivery = values.delivery;
      }
      const response = await recognizeInvoice(body, controller.signal);
      if (controller.signal.aborted) {
        return;
      }
      // The language is read now, not when the request started: the owner may have switched it while waiting.
      const language = i18n.language as Language;
      changeDraft((draft) => applyRecognition(draft, response, values.supplierId, language));
      setInvoiceBrand(response.brand ?? '');
      for (const warning of response.warnings) {
        notifyWarning(invoiceWarningText(warning, language));
      }
      notifySuccess(`Розпізнано рядків: ${response.lines.length}`);
      recognizeController.current = null;
      setRecognizing(false);
      recognizeModal.close();
    } catch (error) {
      if (controller.signal.aborted) {
        return;
      }
      notifyError(error);
      recognizeController.current = null;
      setRecognizing(false);
    }
  };

  const handleConfirmPending = (key: string, product: Product) => {
    setPendingSearch({ key: null, text: '' });
    changeDraft((draft) => confirmPendingLine(draft, key, product));
  };

  const handleRemovePending = (key: string) => {
    setPendingSearch({ key: null, text: '' });
    changeDraft((draft) => hideDifference(removePendingLine(draft, key)));
  };

  const handleNewProduct = () => {
    setCreatingForKey(null);
    setProductInitialValues(emptyProductForm);
    setProductFormKey((key) => key + 1);
    productModal.open();
  };

  const handleCreatePendingProduct = (key: string) => {
    const pending = opened?.draft.pendingLines.find((line) => line.key === key);
    if (!pending) {
      return;
    }
    setCreatingForKey(key);
    setProductInitialValues(pendingLineToFormValues(pending, invoiceBrand));
    setProductFormKey((current) => current + 1);
    productModal.open();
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
      const pending = opened?.draft.pendingLines.find((line) => line.key === creatingForKey);
      if (pending) {
        const created = await createProduct(toProductForPendingLine(product, pending));
        handleConfirmPending(pending.key, created);
      } else {
        addProduct(await createProduct(product));
      }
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
    if (opened.draft.pendingLines.length > 0) {
      notifyError(PENDING_MESSAGE);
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
    if (opened.draft.pendingLines.length > 0) {
      notifyError(PENDING_MESSAGE);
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
            pendingSearchKey={pendingSearch.key}
            pendingSearch={pendingSearch.text}
            onPendingSearchChange={(key, text) => setPendingSearch({ key, text })}
            pendingSearchResults={pendingSearch.text.trim() ? (foundPending.data?.items ?? []) : []}
            pendingSearchLoading={foundPending.loading}
            onNewProduct={handleNewProduct}
            onRecognize={recognizeModal.open}
            onConfirmPending={handleConfirmPending}
            onCreatePendingProduct={handleCreatePendingProduct}
            onRemovePending={handleRemovePending}
          />
        </Paper>

        <Modal opened={productOpened} onClose={productModal.close} title="Новий товар" size="xl">
          <ProductForm
            key={productFormKey}
            initialValues={productInitialValues}
            onSubmit={handleCreateProduct}
            brands={brandNames}
            categories={categoryNames}
          />
        </Modal>

        <RecognizeInvoiceModal
          opened={recognizeOpened}
          suppliers={supplierChoices}
          defaultSupplierId={opened.draft.supplierId}
          busy={recognizing}
          onSubmit={handleRecognizeSubmit}
          onClose={handleRecognizeClose}
        />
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
