import type { Product } from '@crm/shared';
import { Badge, Button, Group, Loader, ScrollArea, Select, Table, Text } from '@mantine/core';
import type { PendingInvoiceLine } from '../types/receipt';
import { formatMoney } from '../utils/money';

interface PendingInvoiceLinesProps {
  lines: PendingInvoiceLine[];
  searchKey: string | null;
  search: string;
  onSearchChange: (key: string, text: string) => void;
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
  searchKey,
  search,
  onSearchChange,
  searchResults,
  searchLoading = false,
  onConfirm,
  onCreateProduct,
  onRemove,
}: PendingInvoiceLinesProps) => {
  if (lines.length === 0) {
    return null;
  }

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
            const isActive = line.key === searchKey;
            const rowSearch = isActive ? search : '';
            const source = rowSearch.trim() === '' ? line.candidates : searchResults;
            const options = source.map((product) => ({
              value: String(product.id),
              label: product.name,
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
                  <Group gap="xs">
                    {suggestedProduct !== null && (
                      <>
                        <Text>{suggestedProduct.name}</Text>
                        <Button size="xs" onClick={() => onConfirm(line.key, suggestedProduct)}>
                          Підтвердити
                        </Button>
                      </>
                    )}
                    <Select
                      aria-label="Інший товар"
                      placeholder="Інший товар…"
                      searchable
                      maxDropdownHeight={300}
                      data={options}
                      value={null}
                      searchValue={rowSearch}
                      onSearchChange={(text) => onSearchChange(line.key, text)}
                      filter={({ options: all }) => all}
                      rightSection={isActive && searchLoading ? <Loader size="xs" /> : undefined}
                      nothingFoundMessage={searchLoading && isActive ? 'Шукаю…' : 'Нічого не знайдено'}
                      onChange={(value) => {
                        const chosen = source.find((product) => String(product.id) === value);
                        if (chosen !== undefined) {
                          onConfirm(line.key, chosen);
                        }
                      }}
                    />
                    {line.status === 'notFound' && (
                      <Button size="xs" variant="default" onClick={() => onCreateProduct(line.key)}>
                        Створити товар
                      </Button>
                    )}
                    <Button size="xs" variant="subtle" color="red" onClick={() => onRemove(line.key)}>
                      Видалити
                    </Button>
                  </Group>
                </Table.Td>
              </Table.Tr>
            );
          })}
        </Table.Tbody>
      </Table>
    </ScrollArea>
  );
};
