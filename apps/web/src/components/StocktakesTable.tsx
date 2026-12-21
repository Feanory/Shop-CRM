import type { StocktakeSummary } from '@crm/shared';
import { Badge, ScrollArea, Table, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../hooks/useFormat';
import { useIsCompact } from '../hooks/useIsCompact';
import { useLanguage } from '../hooks/useLanguage';
import { stocktakeScopeLabel, stocktakeStatusColor, stocktakeStatusLabel } from '../utils/stocktakeStatus';
import { CompactList } from './CompactList';

interface StocktakesTableProps {
  stocktakes: StocktakeSummary[];
  onOpen: (stocktake: StocktakeSummary) => void;
}

/** List of stocktakes, newest first. Click a row to open one. */
export const StocktakesTable = ({ stocktakes, onOpen }: StocktakesTableProps) => {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const { formatDateTime, formatMoney } = useFormat();
  const isCompact = useIsCompact();

  /** Money of a posted stocktake; nothing while it is still being counted. */
  const postedMoney = (stocktake: StocktakeSummary, value: string): string => {
    if (stocktake.status !== 'POSTED') {
      return '';
    }
    return formatMoney(value);
  };

  if (stocktakes.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl">
        {t('stocktakes.none')}
      </Text>
    );
  }

  if (isCompact) {
    return (
      <CompactList
        items={stocktakes.map((stocktake) => ({
          key: stocktake.id,
          title: stocktakeScopeLabel(stocktake, language),
          details: (
            <>
              <div>
                {`${t('common.number')}${stocktake.id}, ${formatDateTime(stocktake.postedAt ?? stocktake.createdAt)}`}
              </div>
              {stocktake.note && <div>{stocktake.note}</div>}
              {stocktake.status === 'POSTED' && (
                <>
                  <div>{`${t('stocktakes.columnShortage')}: ${formatMoney(stocktake.shortageCost)}`}</div>
                  <div>{`${t('stocktakes.columnSurplus')}: ${formatMoney(stocktake.surplusCost)}`}</div>
                </>
              )}
            </>
          ),
          value: t('stocktakes.countedOf', { counted: stocktake.countedCount, total: stocktake.itemCount }),
          extra: (
            <Badge color={stocktakeStatusColor(stocktake.status)}>
              {stocktakeStatusLabel(stocktake.status, language)}
            </Badge>
          ),
          onClick: () => onOpen(stocktake),
        }))}
      />
    );
  }

  return (
    <ScrollArea type="auto">
      <Table striped highlightOnHover miw={760}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{t('common.number')}</Table.Th>
            <Table.Th>{t('stocktakes.columnDate')}</Table.Th>
            <Table.Th>{t('stocktakes.columnScope')}</Table.Th>
            <Table.Th ta="right">{t('stocktakes.columnCounted')}</Table.Th>
            <Table.Th ta="right">{t('stocktakes.columnShortage')}</Table.Th>
            <Table.Th ta="right">{t('stocktakes.columnSurplus')}</Table.Th>
            <Table.Th>{t('stocktakes.columnStatus')}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {stocktakes.map((stocktake) => (
            <Table.Tr key={stocktake.id} onClick={() => onOpen(stocktake)} style={{ cursor: 'pointer' }}>
              <Table.Td ff="monospace">{stocktake.id}</Table.Td>
              <Table.Td style={{ whiteSpace: 'nowrap' }}>
                {formatDateTime(stocktake.postedAt ?? stocktake.createdAt)}
              </Table.Td>
              <Table.Td>
                <Text>{stocktakeScopeLabel(stocktake, language)}</Text>
                {stocktake.note && (
                  <Text size="xs" c="dimmed">
                    {stocktake.note}
                  </Text>
                )}
              </Table.Td>
              <Table.Td ta="right">
                {t('stocktakes.countedOf', { counted: stocktake.countedCount, total: stocktake.itemCount })}
              </Table.Td>
              <Table.Td ta="right" c="red" style={{ whiteSpace: 'nowrap' }}>
                {postedMoney(stocktake, stocktake.shortageCost)}
              </Table.Td>
              <Table.Td ta="right" c="green" style={{ whiteSpace: 'nowrap' }}>
                {postedMoney(stocktake, stocktake.surplusCost)}
              </Table.Td>
              <Table.Td>
                <Badge color={stocktakeStatusColor(stocktake.status)} variant="light">
                  {stocktakeStatusLabel(stocktake.status, language)}
                </Badge>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </ScrollArea>
  );
};
