import type { Product } from '@crm/shared';
import { Badge, Button, Group, ScrollArea, Select, Stack, Table, Text } from '@mantine/core';
import { useState } from 'react';
import type { PendingInvoiceLine } from '../types/receipt';
import { formatMoney } from '../utils/money';
import { ProductPicker } from './ProductPicker';

interface PendingInvoiceLinesProps {
  lines: PendingInvoiceLine[];
  search: string;
  onSearchChange: (search: string) => void;
  searchResults: Product[];
  searchLoading?: boolean;
  onConfirm: (key: string, product: Product) => void;
  onCreateProduct: (key: string) => void;
  onRemove: (key: string) => void;
}

const invoiceName = (line: PendingInvoiceLine): string => {
  const parts: string[] = [];
  if (line.scent !== null) {
    parts.push(line.scent);
  }
  if (line.type !== null) {
    parts.push(line.type);
  }
  if (line.itemNo !== null) {
    parts.push(`Item No ${line.itemNo}`);
  }
  return parts.join(' · ');
};

/** Recognized invoice lines that wait for the user to confirm or choose a product. */
export const PendingInvoiceLines = ({
  lines,
  search,
  onSearchChange,
  searchResults,
  searchLoading = false,
  onConfirm,
  onCreateProduct,
  onRemove,
}: PendingInvoiceLinesProps) => {
  const [pickerKey, setPickerKey] = useState<string | null>(null);

  if (lines.length === 0) {
    return null;
  }

  const handlePick = (key: string, product: Product) => {
    onConfirm(key, product);
    setPickerKey(null);
    onSearchChange('');
  };

  const handleTogglePicker = (key: string) => {
    if (pickerKey === key) {
      setPickerKey(null);
    } else {
      setPickerKey(key);
    }
  };

  return (
    <ScrollArea type="auto">
      <Table striped verticalSpacing="xs" miw={860}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>З накладної</Table.Th>
            <Table.Th>К-сть</Table.Th>
            <Table.Th>Ціна, грн</Table.Th>
            <Table.Th>Статус</Table.Th>
            <Table.Th>Товар</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {lines.map((line) => {
            const candidateOptions = line.candidates.map((candidate) => ({
              value: String(candidate.id),
              label: candidate.name,
            }));
            const suggestedProduct = line.product;
            return (
              <Table.Tr key={line.key}>
                <Table.Td>
                  <Text>{invoiceName(line)}</Text>
                </Table.Td>
                <Table.Td>{line.quantity}</Table.Td>
                <Table.Td style={{ whiteSpace: 'nowrap' }}>
                  {line.unitCost === null ? '—' : formatMoney(line.unitCost)}
                </Table.Td>
                <Table.Td>
                  {line.status === 'notFound' ? (
                    <Badge color="red">Не знайдено</Badge>
                  ) : (
                    <Badge color="yellow">Перевірте</Badge>
                  )}
                </Table.Td>
                <Table.Td>
                  <Stack gap="xs">
                    <Group gap="xs">
                      {suggestedProduct !== null && (
                        <>
                          <Text>{suggestedProduct.name}</Text>
                          <Button size="xs" onClick={() => onConfirm(line.key, suggestedProduct)}>
                            Підтвердити
                          </Button>
                        </>
                      )}
                      {suggestedProduct === null && candidateOptions.length > 0 && (
                        <Select
                          aria-label="Кандидати"
                          placeholder="Оберіть товар"
                          data={candidateOptions}
                          value={null}
                          onChange={(value) => {
                            const chosen = line.candidates.find((candidate) => String(candidate.id) === value);
                            if (chosen !== undefined) {
                              onConfirm(line.key, chosen);
                            }
                          }}
                        />
                      )}
                      <Button size="xs" variant="default" onClick={() => handleTogglePicker(line.key)}>
                        Інший товар
                      </Button>
                      {line.status === 'notFound' && (
                        <Button size="xs" variant="default" onClick={() => onCreateProduct(line.key)}>
                          Створити товар
                        </Button>
                      )}
                      <Button size="xs" variant="subtle" color="red" onClick={() => onRemove(line.key)}>
                        Видалити
                      </Button>
                    </Group>
                    {pickerKey === line.key && (
                      <ProductPicker
                        search={search}
                        onSearchChange={onSearchChange}
                        results={searchResults}
                        loading={searchLoading}
                        onPick={(product) => handlePick(line.key, product)}
                      />
                    )}
                  </Stack>
                </Table.Td>
              </Table.Tr>
            );
          })}
        </Table.Tbody>
      </Table>
    </ScrollArea>
  );
};
