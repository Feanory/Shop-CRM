import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeReceiptSummary } from '../test/fixtures';
import { render } from '../test/render';
import { ReceiptsTable } from './ReceiptsTable';

describe('ReceiptsTable', () => {
  it('shows a hint when there are no receipts', () => {
    render(<ReceiptsTable receipts={[]} onOpen={vi.fn()} />);

    expect(screen.getByText('No receipts')).toBeInTheDocument();
  });

  it('shows supplier, total and status of every receipt', () => {
    const withoutSupplier = { id: 2, supplier: null, supplierId: null, invoiceNumber: null };
    const receipts = [
      makeReceiptSummary(),
      makeReceiptSummary({ ...withoutSupplier, status: 'POSTED', total: '99.50' }),
    ];
    render(<ReceiptsTable receipts={receipts} onOpen={vi.fn()} />);

    expect(screen.getByText('Аромат ТОВ')).toBeInTheDocument();
    expect(screen.getByText('РН-42')).toBeInTheDocument();
    expect(screen.getByText('draft')).toBeInTheDocument();
    expect(screen.getByText('posted')).toBeInTheDocument();
    expect(screen.getByText(/99\.50 UAH/)).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
  });

  it('opens a receipt on row click', async () => {
    const onOpen = vi.fn();
    const receipt = makeReceiptSummary();
    render(<ReceiptsTable receipts={[receipt]} onOpen={onOpen} />);

    await userEvent.click(screen.getByText('Аромат ТОВ'));

    expect(onOpen).toHaveBeenCalledWith(receipt);
  });

  it('shows the column headers in English', () => {
    render(<ReceiptsTable receipts={[makeReceiptSummary()]} onOpen={vi.fn()} />);

    for (const header of ['Date', 'Supplier', 'Supplier invoice', 'Items', 'Total', 'Status']) {
      expect(screen.getByRole('columnheader', { name: header })).toBeInTheDocument();
    }
  });

  it('renders the list in Ukrainian', () => {
    const receipts = [makeReceiptSummary(), makeReceiptSummary({ id: 2, status: 'POSTED', total: '1234.50' })];
    render(<ReceiptsTable receipts={receipts} onOpen={vi.fn()} />, { language: 'uk' });

    for (const header of ['Дата', 'Постачальник', 'Накладна постачальника', 'Позицій', 'Сума', 'Статус']) {
      expect(screen.getByRole('columnheader', { name: header })).toBeInTheDocument();
    }
    expect(screen.getByText('чернетка')).toBeInTheDocument();
    expect(screen.getByText('проведено')).toBeInTheDocument();
    expect(screen.getByText(/1\s234,50 грн/)).toBeInTheDocument();
  });

  it('shows the empty hint in Ukrainian', () => {
    render(<ReceiptsTable receipts={[]} onOpen={vi.fn()} />, { language: 'uk' });

    expect(screen.getByText('Накладних немає')).toBeInTheDocument();
  });
});
