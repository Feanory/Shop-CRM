import type { Product, Supplier } from '@crm/shared';
import { Button, Group, Select, SimpleGrid, Stack, Text, TextInput } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import type { ReceiptDraft } from '../types/receipt';
import { formatMoney } from '../utils/money';
import { addLine, draftTotal, removeLine, updateLine, type ReceiptLineChanges } from '../utils/receiptDraft';
import { BarcodeForm } from './BarcodeForm';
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
}: ReceiptEditorProps) => {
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
          label="Постачальник"
          placeholder="Не вказано"
          data={supplierOptions}
          value={draft.supplierId === null ? null : String(draft.supplierId)}
          onChange={handleSupplierChange}
          searchable
          clearable
          disabled={readOnly}
        />
        <TextInput
          label="Номер накладної постачальника"
          value={draft.invoiceNumber}
          onChange={(event) => onChange({ ...draft, invoiceNumber: event.currentTarget.value })}
          disabled={readOnly}
        />
        <TextInput
          label="Коментар"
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
              Новий товар
            </Button>
          </Group>
        </Stack>
      )}

      <ReceiptLinesTable
        lines={draft.lines}
        readOnly={readOnly}
        onChangeLine={handleChangeLine}
        onRemoveLine={handleRemoveLine}
      />

      <Group justify="flex-end" gap="xs">
        <Text c="dimmed">Позицій: {draft.lines.length}</Text>
        <Text fw={700} size="lg">
          Разом: {formatMoney(draftTotal(draft.lines))}
        </Text>
      </Group>
    </Stack>
  );
};
