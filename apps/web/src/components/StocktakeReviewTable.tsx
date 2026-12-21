import type { StocktakeItem } from '@crm/shared';
import { ScrollArea, Stack, Switch, Table, Text } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../hooks/useFormat';
import { useIsCompact } from '../hooks/useIsCompact';
import { formatDifference, lineDifference, lineDifferenceCost } from '../utils/stocktake';
import { CompactList } from './CompactList';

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
  const { t } = useTranslation();
  const { formatMoney } = useFormat();
  const isCompact = useIsCompact();
  const [showAll, setShowAll] = useState(false);

  let shown = items;
  if (!showAll) {
    shown = items.filter(needsAttention);
  }

  return (
    <Stack>
      <Switch
        label={t('stocktakes.showAllProducts')}
        checked={showAll}
        onChange={(event) => setShowAll(event.currentTarget.checked)}
      />
      {shown.length === 0 && (
        <Text c="dimmed" ta="center" py="xl">
          {t('stocktakes.noDifferences')}
        </Text>
      )}
      {shown.length > 0 && isCompact && (
        <CompactList
          items={shown.map((item) => {
            const difference = lineDifference(item);
            const color = differenceColor(difference);
            return {
              key: item.productId,
              title: item.product.name,
              details: (
                <>
                  <div>{item.product.sku}</div>
                  <div>{`${t('stocktakes.columnExpected')}: ${item.expected ?? '—'}`}</div>
                  <div>{`${t('stocktakes.columnCountedShort')}: ${item.counted ?? t('stocktakes.notCountedYet')}`}</div>
                </>
              ),
              value: (
                <Text span inherit c={color}>
                  {difference === null ? '—' : formatDifference(difference)}
                </Text>
              ),
              extra: difference !== null && (
                <Text size="sm" c={color}>
                  {formatMoney(lineDifferenceCost(item))}
                </Text>
              ),
            };
          })}
        />
      )}
      {shown.length > 0 && !isCompact && (
        <ScrollArea type="auto">
          <Table striped verticalSpacing="xs" miw={640}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t('stocktakes.columnProduct')}</Table.Th>
                <Table.Th ta="right">{t('stocktakes.columnExpected')}</Table.Th>
                <Table.Th ta="right">{t('stocktakes.columnCountedShort')}</Table.Th>
                <Table.Th ta="right">{t('stocktakes.columnDifference')}</Table.Th>
                <Table.Th ta="right">{t('stocktakes.columnTotal')}</Table.Th>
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
                          {t('stocktakes.notCountedYet')}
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
