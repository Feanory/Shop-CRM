import type { StocktakeItem } from '@crm/shared';
import { ScrollArea, Stack, Switch, Table, Text } from '@mantine/core';
import { useState } from 'react';
import { formatMoney } from '../utils/money';
import { formatDifference, lineDifference, lineDifferenceCost } from '../utils/stocktake';

interface StocktakeReviewTableProps {
  items: StocktakeItem[];
}

const differenceColor = (difference: number | null): string | undefined => {
  if (difference === null) {
    return 'dimmed';
  }
  if (difference < 0) {
    return 'red';
  }
  if (difference > 0) {
    return 'green';
  }
  return undefined;
};

/** Lines that need attention: a difference, or not counted at all. */
const needsAttention = (item: StocktakeItem): boolean => lineDifference(item) !== 0;

/** Step 2 of a stocktake: what the system expected next to what was counted. */
export const StocktakeReviewTable = ({ items }: StocktakeReviewTableProps) => {
  const [showAll, setShowAll] = useState(false);

  let shown = items;
  if (!showAll) {
    shown = items.filter(needsAttention);
  }

  return (
    <Stack>
      <Switch
        label="Показати всі товари, не лише розбіжності"
        checked={showAll}
        onChange={(event) => setShowAll(event.currentTarget.checked)}
      />
      {shown.length === 0 ? (
        <Text c="dimmed" ta="center" py="xl">
          Розбіжностей немає: усе збігається з програмою
        </Text>
      ) : (
        <ScrollArea type="auto">
          <Table striped verticalSpacing="xs" miw={640}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Товар</Table.Th>
                <Table.Th ta="right">За програмою</Table.Th>
                <Table.Th ta="right">Пораховано</Table.Th>
                <Table.Th ta="right">Різниця</Table.Th>
                <Table.Th ta="right">Сума</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {shown.map((item) => {
                const difference = lineDifference(item);
                const color = differenceColor(difference);
                return (
                  <Table.Tr key={item.productId}>
                    <Table.Td>
                      <Text>{item.product.name}</Text>
                      <Text size="xs" c="dimmed" ff="monospace">
                        {item.product.sku}
                      </Text>
                    </Table.Td>
                    <Table.Td ta="right">{item.expected ?? '—'}</Table.Td>
                    <Table.Td ta="right">
                      {item.counted === null ? (
                        <Text span size="sm" c="orange">
                          не пораховано
                        </Text>
                      ) : (
                        item.counted
                      )}
                    </Table.Td>
                    <Table.Td ta="right" c={color} fw={700}>
                      {difference === null ? '—' : formatDifference(difference)}
                    </Table.Td>
                    <Table.Td ta="right" c={color} style={{ whiteSpace: 'nowrap' }}>
                      {difference === null ? '—' : formatMoney(lineDifferenceCost(item))}
                    </Table.Td>
                  </Table.Tr>
                );
              })}
            </Table.Tbody>
          </Table>
        </ScrollArea>
      )}
    </Stack>
  );
};
