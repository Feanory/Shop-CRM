import type { Product, Supplier } from '@crm/shared';
import { Button, Group, Select, SimpleGrid, Stack, Text, TextInput } from '@mantine/core';
import { IconFileInvoice, IconPlus } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../hooks/useFormat';
import { useLanguage } from '../hooks/useLanguage';
import type { ReceiptDraft } from '../types/receipt';
import { invoiceDifference } from '../utils/invoiceLines';
import { addLine, draftTotal, removeLine, updateLine, type ReceiptLineChanges } from '../utils/receiptDraft';
import { BarcodeForm } from './BarcodeForm';
import { PendingInvoiceLines } from './PendingInvoiceLines';
import { ProductPicker } from './ProductPicker';
import { ReceiptLinesTable } from './ReceiptLinesTable';

interface ReceiptEditorProps {
  draft: ReceiptDraft;
  onChange: (draft: ReceiptDraft) => void;
  /** Suppliers to choose from. */
  suppliers: Supplier[];
  /** A posted receipt: nothing can be changed. */
  readOnly?: boolean;
  onScan: (barcode: string) => void;
  search: string;
  onSearchChange: (search: string) => void;
  searchResults: Product[];
  searchLoading?: boolean;
  /** Opens the "new product" form for goods that are not in the catalog yet. */
  onNewProduct: () => void;
  /** Opens invoice recognition; the button shows on an empty receipt. */
  onRecognize?: () => void;
  pendingSearchKey?: string | null;
  pendingSearch?: string;
  onPendingSearchChange?: (key: string, text: string) => void;
  pendingSearchResults?: Product[];
  pendingSearchLoading?: boolean;
  onConfirmPending?: (key: string, product: Product) => void;
  onCreatePendingProduct?: (key: string) => void;
  onRemovePending?: (key: string) => void;
}

/** Form of one goods receipt: supplier, invoice number, ways to add products and the lines. */
export const ReceiptEditor = ({
  draft,
  onChange,
  suppliers,
  readOnly = false,
  onScan,
  search,
  onSearchChange,
  searchResults,
  searchLoading = false,
  onNewProduct,
  onRecognize,
  pendingSearchKey = null,
  pendingSearch = '',
  onPendingSearchChange = () => {},
  pendingSearchResults = [],
  pendingSearchLoading = false,
  onConfirmPending = () => {},
  onCreatePendingProduct = () => {},
  onRemovePending = () => {},
}: ReceiptEditorProps) => {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const { formatMoney } = useFormat();
  const showRecognize =
    onRecognize !== undefined && !readOnly && draft.lines.length === 0 && draft.pendingLines.length === 0;
  const difference = invoiceDifference(draft, language);

  const supplierOptions = suppliers.map((supplier) => ({ value: String(supplier.id), label: supplier.name }));

  const handleSupplierChange = (value: string | null) => {
    onChange({ ...draft, supplierId: value === null ? null : Number(value) });
  };

  const handlePick = (product: Product) => {
    onChange({ ...draft, lines: addLine(draft.lines, product) });
    onSearchChange('');
  };

  const handleChangeLine = (productId: number, changes: ReceiptLineChanges) => {
    onChange({ ...draft, lines: updateLine(draft.lines, productId, changes) });
  };

  const handleRemoveLine = (productId: number) => {
    onChange({ ...draft, lines: removeLine(draft.lines, productId) });
  };

  return (
    <Stack>
      <SimpleGrid cols={{ base: 1, sm: 3 }}>
        <Select
          label={t('receipts.supplier')}
          placeholder={t('receipts.notSpecified')}
          data={supplierOptions}
          value={draft.supplierId === null ? null : String(draft.supplierId)}
          onChange={handleSupplierChange}
          searchable
          clearable
          disabled={readOnly}
        />
        <TextInput
          label={t('receipts.invoiceNumber')}
          value={draft.invoiceNumber}
          onChange={(event) => onChange({ ...draft, invoiceNumber: event.currentTarget.value })}
          disabled={readOnly}
        />
        <TextInput
          label={t('receipts.comment')}
          value={draft.note}
          onChange={(event) => onChange({ ...draft, note: event.currentTarget.value })}
          disabled={readOnly}
        />
      </SimpleGrid>

      {!readOnly && (
        <Stack gap="xs">
          <BarcodeForm onScan={onScan} />
          <Group align="flex-start" wrap="nowrap">
            <Stack flex={1} gap={0}>
              <ProductPicker
                search={search}
                onSearchChange={onSearchChange}
                results={searchResults}
                loading={searchLoading}
                onPick={handlePick}
              />
            </Stack>
            <Button variant="default" leftSection={<IconPlus size={18} />} onClick={onNewProduct}>
              {t('receipts.newProduct')}
            </Button>
          </Group>
        </Stack>
      )}

      {showRecognize && (
        <Group>
          <Button variant="light" leftSection={<IconFileInvoice size={18} />} onClick={onRecognize}>
            {t('receipts.recognise')}
          </Button>
        </Group>
      )}

      {draft.pendingLines.length > 0 && (
        <PendingInvoiceLines
          lines={draft.pendingLines}
          searchKey={pendingSearchKey}
          search={pendingSearch}
          onSearchChange={onPendingSearchChange}
          searchResults={pendingSearchResults}
          searchLoading={pendingSearchLoading}
          onConfirm={onConfirmPending}
          onCreateProduct={onCreatePendingProduct}
          onRemove={onRemovePending}
        />
      )}

      <ReceiptLinesTable
        lines={draft.lines}
        readOnly={readOnly}
        onChangeLine={handleChangeLine}
        onRemoveLine={handleRemoveLine}
      />

      {difference !== null && <Text c="dimmed">{t('receipts.difference', { difference })}</Text>}

      <Group justify="flex-end" gap="xs">
        <Text c="dimmed">{t('receipts.itemsCount', { items: draft.lines.length })}</Text>
        <Text fw={700} size="lg">
          {t('receipts.totalSum', { sum: formatMoney(draftTotal(draft.lines)) })}
        </Text>
      </Group>
    </Stack>
  );
};
