import { Group, ScrollArea, Table, Text } from '@mantine/core';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useIsCompact } from '../hooks/useIsCompact';
import { CompactList } from './CompactList';

export interface ReportColumn<Row> {
  label: string;
  render: (row: Row) => ReactNode;
  alignRight?: boolean;
  /** Value for the totals row; columns without it stay empty there. */
  total?: (rows: Row[]) => ReactNode;
}

interface ReportTableProps<Row> {
  rows: Row[];
  columns: ReportColumn<Row>[];
  rowKey: (row: Row) => string | number;
  emptyText: string;
  maxHeight?: number | string;
}

/** One column of a row on a small screen: its name on the left, the value on the right. */
const LabelledValue = ({ label, value }: { label: string; value: ReactNode }) => (
  <Group justify="space-between" gap="sm" wrap="nowrap" align="flex-start">
    <span>{label}</span>
    <Text component="div" size="sm" c="var(--mantine-color-text)" ta="right">
      {value}
    </Text>
  </Group>
);

/** Plain report table: header, rows and an optional totals row at the bottom. */
export const ReportTable = <Row,>({ rows, columns, rowKey, emptyText, maxHeight = 520 }: ReportTableProps<Row>) => {
  const { t } = useTranslation();
  const isCompact = useIsCompact();

  if (rows.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="lg">
        {emptyText}
      </Text>
    );
  }

  const hasTotals = columns.some((column) => column.total !== undefined);

  if (isCompact) {
    const [titleColumn, ...otherColumns] = columns;
    const items = rows.map((row) => ({
      key: rowKey(row),
      title: titleColumn.render(row),
      details: otherColumns.map((column) => (
        <LabelledValue key={column.label} label={column.label} value={column.render(row)} />
      )),
    }));
    if (hasTotals) {
      items.push({
        key: 'total',
        title: t('reports.total'),
        details: otherColumns
          .filter((column) => column.total !== undefined)
          .map((column) => <LabelledValue key={column.label} label={column.label} value={column.total?.(rows)} />),
      });
    }
    return <CompactList items={items} />;
  }

  return (
    <ScrollArea.Autosize mah={maxHeight} type="auto">
      <Table striped highlightOnHover stickyHeader>
        <Table.Thead>
          <Table.Tr>
            {columns.map((column) => (
              <Table.Th key={column.label} ta={column.alignRight ? 'right' : undefined}>
                {column.label}
              </Table.Th>
            ))}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.map((row) => (
            <Table.Tr key={rowKey(row)}>
              {columns.map((column) => (
                <Table.Td key={column.label} ta={column.alignRight ? 'right' : undefined}>
                  {column.render(row)}
                </Table.Td>
              ))}
            </Table.Tr>
          ))}
        </Table.Tbody>
        {hasTotals && (
          <Table.Tfoot>
            <Table.Tr fw={700} aria-label={t('reports.total')}>
              {columns.map((column) => (
                <Table.Td key={column.label} ta={column.alignRight ? 'right' : undefined}>
                  {column.total?.(rows)}
                </Table.Td>
              ))}
            </Table.Tr>
          </Table.Tfoot>
        )}
      </Table>
    </ScrollArea.Autosize>
  );
};

/** Sums a numeric or money-string field over rows, for totals. Display only. */
export const sumBy = <Row,>(rows: Row[], value: (row: Row) => string | number | null | undefined): number =>
  rows.reduce((sum, row) => sum + Number(value(row) ?? 0), 0);
