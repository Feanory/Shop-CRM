import type { StocktakeItem } from '@crm/shared';
import { ActionIcon, Button, NumberInput, ScrollArea, Stack, Table, Text } from '@mantine/core';
import { IconTrash } from '@tabler/icons-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

/** Rows shown at first and added by the "Show more" button: thousands of inputs at once make the page slow. */
const ROWS_STEP = 100;

interface StocktakeCountTableProps {
  items: StocktakeItem[];
  onSetCount: (productId: number, counted: number | null) => void;
  onRemoveLine: (productId: number) => void;
  /** Text shown when there are no lines. */
  emptyText: string;
}

interface CountInputProps {
  item: StocktakeItem;
  onSetCount: (productId: number, counted: number | null) => void;
}

/** Counted amount; saved when the user leaves the field or presses Enter. Empty = not counted. */
const CountInput = ({ item, onSetCount }: CountInputProps) => {
  const { t } = useTranslation();
  const [value, setValue] = useState<string | number>(item.counted ?? '');

  const save = () => {
    let counted: number | null = null;
    if (value !== '') {
      counted = Number(value);
    }
    if (counted !== item.counted) {
      onSetCount(item.productId, counted);
    }
  };

  return (
    <NumberInput
      aria-label={t('stocktakes.countedLabel', { name: item.product.name })}
      w={{ base: 88, sm: 110 }}
      min={0}
      allowDecimal={false}
      allowNegative={false}
      placeholder="—"
      value={value}
      onChange={setValue}
      onBlur={save}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.currentTarget.blur();
        }
      }}
    />
  );
};

/** Lines of a stocktake being counted. Blind: the expected stock is not shown. */
export const StocktakeCountTable = ({ items, onSetCount, onRemoveLine, emptyText }: StocktakeCountTableProps) => {
  const { t } = useTranslation();
  const [visibleRows, setVisibleRows] = useState(ROWS_STEP);

  if (items.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl">
        {emptyText}
      </Text>
    );
  }

  const shown = items.slice(0, visibleRows);
  const hidden = items.length - shown.length;

  return (
    <Stack>
      <ScrollArea type="auto">
        <Table striped verticalSpacing="xs" miw={{ base: 0, sm: 520 }}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{t('stocktakes.tableProduct')}</Table.Th>
              <Table.Th>{t('stocktakes.tableCountedPcs')}</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {shown.map((item) => (
              <Table.Tr key={item.productId}>
                <Table.Td>
                  <Text>{item.product.name}</Text>
                  <Text size="xs" c="dimmed" ff="monospace">
                    {item.product.sku}
                    {item.product.barcode && ` · ${item.product.barcode}`}
                  </Text>
                </Table.Td>
                <Table.Td>
                  {/* The key resets the field when the count changes elsewhere, e.g. by a scan. */}
                  <CountInput key={String(item.counted)} item={item} onSetCount={onSetCount} />
                </Table.Td>
                <Table.Td>
                  <ActionIcon
                    size="lg"
                    variant="subtle"
                    color="red"
                    aria-label={t('stocktakes.removeLabel', {
                      name: item.product.name,
                    })}
                    onClick={() => onRemoveLine(item.productId)}
                  >
                    <IconTrash size={18} />
                  </ActionIcon>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </ScrollArea>
      {hidden > 0 && (
        <Button variant="default" onClick={() => setVisibleRows((rows) => rows + ROWS_STEP)}>
          {t('stocktakes.showMore', { count: hidden })}
        </Button>
      )}
    </Stack>
  );
};
