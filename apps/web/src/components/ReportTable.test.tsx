import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { render } from '../test/render';
import { ReportTable, sumBy, type ReportColumn } from './ReportTable';

interface Row {
  group: string;
  units: number;
  value: string | null;
}

const rows: Row[] = [
  { group: 'BBW', units: 3, value: '100.50' },
  { group: 'VS', units: 2, value: null },
];

const columns: ReportColumn<Row>[] = [
  { label: 'Brand', render: (row) => row.group, total: () => 'Total' },
  { label: 'Pcs', render: (row) => row.units, alignRight: true, total: (all) => sumBy(all, (row) => row.units) },
];

describe('ReportTable', () => {
  it('renders rows and a totals row', () => {
    render(<ReportTable rows={rows} columns={columns} rowKey={(row) => row.group} emptyText="None" />);

    expect(screen.getByRole('columnheader', { name: 'Brand' })).toBeInTheDocument();
    expect(screen.getByText('BBW')).toBeInTheDocument();
    expect(screen.getByRole('row', { name: 'Total' })).toHaveTextContent('Total5');
  });

  it('has no totals row when no column defines one', () => {
    const plain = columns.map(({ label, render: renderCell }) => ({ label, render: renderCell }));
    render(<ReportTable rows={rows} columns={plain} rowKey={(row) => row.group} emptyText="None" />);

    expect(screen.queryByRole('row', { name: 'Total' })).not.toBeInTheDocument();
  });

  it('shows the empty text', () => {
    render(<ReportTable rows={[]} columns={columns} rowKey={(row) => row.group} emptyText="No data" />);

    expect(screen.getByText('No data')).toBeInTheDocument();
  });
});

describe('ReportTable totals row label', () => {
  it('is named Total in English', () => {
    render(<ReportTable rows={rows} columns={columns} rowKey={(row) => row.group} emptyText="None" />);

    expect(screen.getByRole('row', { name: 'Total' })).toBeInTheDocument();
  });

  it('is named Разом in Ukrainian', () => {
    render(<ReportTable rows={rows} columns={columns} rowKey={(row) => row.group} emptyText="None" />, {
      language: 'uk',
    });

    expect(screen.getByRole('row', { name: 'Разом' })).toBeInTheDocument();
    expect(screen.queryByRole('row', { name: 'Total' })).not.toBeInTheDocument();
  });
});

describe('sumBy', () => {
  it('adds numbers and money strings, treating null as 0', () => {
    expect(sumBy(rows, (row) => row.value)).toBe(100.5);
  });
});
