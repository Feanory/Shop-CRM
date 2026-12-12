import { ActionIcon, Badge, NumberInput, ScrollArea, Table, Text } from '@mantine/core';
import { IconTrash } from '@tabler/icons-react';
import type { ReceiptLine } from '../types/receipt';
import { formatMoney } from '../utils/money';
import { lineTotal, markupPercent, retailPriceAfter, type ReceiptLineChanges } from '../utils/receiptDraft';

interface ReceiptLinesTableProps {
  lines: ReceiptLine[];
  /** A posted receipt: values are shown as text. */
  readOnly?: boolean;
  onChangeLine: (productId: number, changes: ReceiptLineChanges) => void;
  onRemoveLine: (productId: number) => void;
}

const formatMarkup = (line: ReceiptLine): string => {
  const markup = markupPercent(line);
  if (markup === null) {
    return '—';
  }
  return `${markup}%`;
};

const moneyInput = { min: 0, decimalScale: 2, hideControls: true, w: 110 };

/** Lines of a receipt: quantity, delivery cost and an optional new retail price per product. */
export const ReceiptLinesTable = ({ lines, readOnly = false, onChangeLine, onRemoveLine }: ReceiptLinesTableProps) => {
  if (lines.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl">
        Товарів ще немає. Відскануйте штрихкод або знайдіть товар за назвою.
      </Text>
    );
  }

  return (
    <ScrollArea type="auto">
      <Table striped verticalSpacing="xs" miw={860}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Товар</Table.Th>
            <Table.Th ta="right">Залишок</Table.Th>
            <Table.Th>К-сть</Table.Th>
            <Table.Th>Закупівля, грн</Table.Th>
            <Table.Th ta="right">Сума</Table.Th>
            <Table.Th>Роздрібна, грн</Table.Th>
            <Table.Th ta="right">Націнка</Table.Th>
            {!readOnly && <Table.Th />}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {lines.map((line) => {
            const { product } = line;
            return (
              <Table.Tr key={product.id}>
                <Table.Td>
                  <Text>{product.name}</Text>
                  {line.fromMemory && (
                    <Badge size="xs" variant="light">
                      З пам'яті
                    </Badge>
                  )}
                  <Text size="xs" c="dimmed" ff="monospace">
                    {product.sku}
                  </Text>
                </Table.Td>
                <Table.Td ta="right" c="dimmed">
                  {product.stock}
                </Table.Td>
                <Table.Td>
                  {readOnly ? (
                    line.quantity
                  ) : (
                    <NumberInput
                      aria-label={`Кількість: ${product.name}`}
                      w={90}
                      min={1}
                      allowDecimal={false}
                      value={line.quantity}
                      onChange={(quantity) => onChangeLine(product.id, { quantity })}
                    />
                  )}
                </Table.Td>
                <Table.Td>
                  {readOnly ? (
                    formatMoney(line.unitCost)
                  ) : (
                    <NumberInput
                      aria-label={`Ціна закупівлі: ${product.name}`}
                      {...moneyInput}
                      value={line.unitCost}
                      onChange={(unitCost) => onChangeLine(product.id, { unitCost })}
                    />
                  )}
                </Table.Td>
                <Table.Td ta="right" style={{ whiteSpace: 'nowrap' }}>
                  {formatMoney(lineTotal(line))}
                </Table.Td>
                <Table.Td>
                  {readOnly ? (
                    formatMoney(retailPriceAfter(line))
                  ) : (
                    <NumberInput
                      aria-label={`Роздрібна ціна: ${product.name}`}
                      {...moneyInput}
                      placeholder={String(Number(product.retailPrice))}
                      value={line.retailPrice}
                      onChange={(retailPrice) => onChangeLine(product.id, { retailPrice })}
                    />
                  )}
                </Table.Td>
                <Table.Td ta="right" c="dimmed">
                  {formatMarkup(line)}
                </Table.Td>
                {!readOnly && (
                  <Table.Td>
                    <ActionIcon
                      variant="subtle"
                      color="red"
                      aria-label={`Прибрати: ${product.name}`}
                      onClick={() => onRemoveLine(product.id)}
                    >
                      <IconTrash size={18} />
                    </ActionIcon>
                  </Table.Td>
                )}
              </Table.Tr>
            );
          })}
        </Table.Tbody>
      </Table>
    </ScrollArea>
  );
};
