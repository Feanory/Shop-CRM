import { Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../hooks/useFormat';
import { useLanguage } from '../hooks/useLanguage';
import type { ChannelSales } from '../types/reports';
import { salesChannelLabel } from '../utils/salesChannel';
import { ReportTable, sumBy, type ReportColumn } from './ReportTable';

interface SalesByChannelTableProps {
  rows: ChannelSales[];
  /** Show cost and gross profit (owner only). */
  showCost: boolean;
}

/** Compares the sales channels: receipts, discounts, surcharge, returns, revenue and, for the owner, profit. */
export const SalesByChannelTable = ({ rows, showCost }: SalesByChannelTableProps) => {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const { formatMoney } = useFormat();

  /** Sold before returns ÷ receipts, like the "Average receipt" card. */
  const averageReceipt = (list: ChannelSales[]): string => {
    const receipts = sumBy(list, (row) => row.receipts);
    if (receipts === 0) {
      return '—';
    }
    return formatMoney((sumBy(list, (row) => row.revenue) + sumBy(list, (row) => row.returns)) / receipts);
  };

  const moneyColumn = (
    label: string,
    value: (row: ChannelSales) => string | null | undefined,
  ): ReportColumn<ChannelSales> => ({
    label,
    alignRight: true,
    render: (row) => formatMoney(value(row) ?? 0),
    total: (list) => formatMoney(sumBy(list, value)),
  });

  const columns: ReportColumn<ChannelSales>[] = [
    {
      label: t('reports.channel'),
      render: (row) => salesChannelLabel(row.channel, language),
      total: () => t('reports.total'),
    },
    {
      label: t('reports.receipts'),
      alignRight: true,
      render: (row) => row.receipts,
      total: (list) => sumBy(list, (row) => row.receipts),
    },
    {
      label: t('reports.averageReceipt'),
      alignRight: true,
      render: (row) => averageReceipt([row]),
      total: averageReceipt,
    },
    moneyColumn(t('reports.discounts'), (row) => row.discount),
    moneyColumn(t('reports.surcharge'), (row) => row.surcharge),
    moneyColumn(t('reports.returns'), (row) => row.returns),
    moneyColumn(t('reports.revenue'), (row) => row.revenue),
  ];
  if (showCost) {
    columns.push(
      moneyColumn(t('reports.cost'), (row) => row.cost),
      moneyColumn(t('reports.grossProfit'), (row) => row.profit),
    );
  }

  return (
    <>
      <ReportTable
        rows={rows}
        columns={columns}
        rowKey={(row) => row.channel ?? 'none'}
        emptyText={t('reports.noSales')}
      />
      <Text size="sm" c="dimmed" mt="xs">
        {t('reports.channelNote')}
      </Text>
    </>
  );
};
