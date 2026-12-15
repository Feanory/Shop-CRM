import { ScrollArea, Table, Text } from '@mantine/core';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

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

/** Plain report table: header, rows and an optional totals row at the bottom. */
export const ReportTable = <Row,>({ rows, columns, rowKey, emptyText, maxHeight = 520 }: ReportTableProps<Row>) => {
  const { t } = useTranslation();

  if (rows.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="lg">
        {emptyText}
      </Text>
    );
  }

  const hasTotals = columns.some((column) => column.total !== undefined);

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
