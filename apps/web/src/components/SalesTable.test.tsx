import type { SaleListItem } from '@crm/shared';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { SalesTable } from './SalesTable';

const makeSaleListItem = (overrides: Partial<SaleListItem> = {}): SaleListItem => ({
  id: 101,
  createdAt: '2026-12-15T07:05:00.000Z',
  sellerName: null,
  source: 'POS',
  total: '440.00',
  paymentMethod: 'CARD',
  returnStatus: 'NONE',
  ...overrides,
});

describe('SalesTable', () => {
  it('AC-1: shows a hint when there are no sales for the day', () => {
    render(<SalesTable sales={[]} onOpen={vi.fn()} />);

    expect(screen.getByText('No sales on this day')).toBeInTheDocument();
  });

  it('AC-1: shows number, total, payment and source of every sale', () => {
    const sales = [
      makeSaleListItem(),
      makeSaleListItem({ id: 102, source: 'IMPORT', total: '99.50', paymentMethod: 'CASH' }),
      makeSaleListItem({ id: 103, source: 'HOROSHOP', total: '55.00' }),
    ];
    render(<SalesTable sales={sales} onOpen={vi.fn()} />);

    expect(screen.getByText('101')).toBeInTheDocument();
    expect(screen.getByText('102')).toBeInTheDocument();
    expect(screen.getByText('440.00 UAH')).toBeInTheDocument();
    expect(screen.getByText('99.50 UAH')).toBeInTheDocument();
    expect(screen.getByText('55.00 UAH')).toBeInTheDocument();
    expect(screen.getByText('Till')).toBeInTheDocument();
    expect(screen.getByText('Import')).toBeInTheDocument();
    expect(screen.getByText('Horoshop')).toBeInTheDocument();
    expect(screen.getByText('Cash')).toBeInTheDocument();
    expect(screen.getAllByText('Card').length).toBeGreaterThan(0);
  });

  it('AC-1: shows a return badge only for partially and fully returned sales', () => {
    const sales = [
      makeSaleListItem({ id: 1, returnStatus: 'NONE' }),
      makeSaleListItem({ id: 2, returnStatus: 'PARTIAL' }),
      makeSaleListItem({ id: 3, returnStatus: 'FULL' }),
    ];
    render(<SalesTable sales={sales} onOpen={vi.fn()} />);

    expect(screen.getAllByText('Partly returned')).toHaveLength(1);
    expect(screen.getAllByText('Fully returned')).toHaveLength(1);
  });

  it('AC-1: opens a sale on row click', async () => {
    const onOpen = vi.fn();
    const sale = makeSaleListItem();
    render(<SalesTable sales={[sale]} onOpen={onOpen} />);

    await userEvent.click(screen.getByText('101'));

    expect(onOpen).toHaveBeenCalledWith(sale);
  });

  it('AC-17: shows a "Seller" column with the seller name of each sale', () => {
    const sales = [makeSaleListItem({ id: 1, sellerName: 'Олена' }), makeSaleListItem({ id: 2, sellerName: 'Іван' })];
    render(<SalesTable sales={sales} onOpen={vi.fn()} />);

    expect(screen.getByRole('columnheader', { name: 'Seller' })).toBeInTheDocument();
    expect(screen.getByText('Олена')).toBeInTheDocument();
    expect(screen.getByText('Іван')).toBeInTheDocument();
  });

  it('AC-19: shows "—" when the sale has no seller', () => {
    render(<SalesTable sales={[makeSaleListItem({ sellerName: null })]} onOpen={vi.fn()} />);

    const row = screen.getAllByRole('row').find((candidate) => candidate.textContent?.includes('101'));
    expect(row).toBeDefined();
    expect(row?.textContent).toContain('—');
  });

  it('shows the column headers in English', () => {
    render(<SalesTable sales={[makeSaleListItem()]} onOpen={vi.fn()} />);

    for (const name of ['№', 'Time', 'Total', 'Payment', 'Source', 'Seller', 'Returns']) {
      expect(screen.getByRole('columnheader', { name })).toBeInTheDocument();
    }
  });

  it('AC-9: shows the date in the English format', () => {
    render(<SalesTable sales={[makeSaleListItem()]} onOpen={vi.fn()} />);

    expect(screen.getByText('15/12/2026, 09:05')).toBeInTheDocument();
  });

  it('shows the Ukrainian texts', () => {
    const sales = [
      makeSaleListItem({ returnStatus: 'PARTIAL', sellerName: 'Олена' }),
      makeSaleListItem({ id: 102, source: 'IMPORT', total: '1234.50', paymentMethod: 'CASH', returnStatus: 'FULL' }),
    ];
    render(<SalesTable sales={sales} onOpen={vi.fn()} />, { language: 'uk' });

    for (const name of ['№', 'Час', 'Сума', 'Оплата', 'Джерело', 'Продавець', 'Повернення']) {
      expect(screen.getByRole('columnheader', { name })).toBeInTheDocument();
    }
    expect(screen.getAllByText('15.12.26, 09:05')).toHaveLength(2);
    expect(screen.getByText('Каса')).toBeInTheDocument();
    expect(screen.getByText('Імпорт')).toBeInTheDocument();
    expect(screen.getByText('440,00 грн')).toBeInTheDocument();
    // The DOM text is whitespace-normalized, so the group separator is a plain space here.
    expect(screen.getByText('1 234,50 грн')).toBeInTheDocument();
    expect(screen.getByText('Частково')).toBeInTheDocument();
    expect(screen.getByText('Повернено повністю')).toBeInTheDocument();
  });

  it('shows the Ukrainian empty text', () => {
    render(<SalesTable sales={[]} onOpen={vi.fn()} />, { language: 'uk' });

    expect(screen.getByText('За цей день чеків немає')).toBeInTheDocument();
  });
});
