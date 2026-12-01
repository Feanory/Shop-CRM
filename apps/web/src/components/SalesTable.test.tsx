import type { SaleListItem } from '@crm/shared';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { SalesTable } from './SalesTable';

const makeSaleListItem = (overrides: Partial<SaleListItem> = {}): SaleListItem => ({
  id: 101,
  createdAt: '2026-11-13T10:05:00.000Z',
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

    expect(screen.getByText('За цей день чеків немає')).toBeInTheDocument();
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
    expect(screen.getByText(/440,00/)).toBeInTheDocument();
    expect(screen.getByText(/99,50/)).toBeInTheDocument();
    expect(screen.getByText(/55,00/)).toBeInTheDocument();
    expect(screen.getByText('Каса')).toBeInTheDocument();
    expect(screen.getByText('Імпорт')).toBeInTheDocument();
    expect(screen.getByText('Хорошоп')).toBeInTheDocument();
    expect(screen.getByText('Готівка')).toBeInTheDocument();
    expect(screen.getAllByText('Картка').length).toBeGreaterThan(0);
  });

  it('AC-1: shows a return badge only for partially and fully returned sales', () => {
    const sales = [
      makeSaleListItem({ id: 1, returnStatus: 'NONE' }),
      makeSaleListItem({ id: 2, returnStatus: 'PARTIAL' }),
      makeSaleListItem({ id: 3, returnStatus: 'FULL' }),
    ];
    render(<SalesTable sales={sales} onOpen={vi.fn()} />);

    expect(screen.getAllByText('Частково')).toHaveLength(1);
    expect(screen.getAllByText('Повернено повністю')).toHaveLength(1);
  });

  it('AC-1: opens a sale on row click', async () => {
    const onOpen = vi.fn();
    const sale = makeSaleListItem();
    render(<SalesTable sales={[sale]} onOpen={onOpen} />);

    await userEvent.click(screen.getByText('101'));

    expect(onOpen).toHaveBeenCalledWith(sale);
  });

  it('AC-17: shows a «Продавець» column with the seller name of each sale', () => {
    const sales = [
      makeSaleListItem({ id: 1, sellerName: 'Олена' }),
      makeSaleListItem({ id: 2, sellerName: 'Іван' }),
    ];
    render(<SalesTable sales={sales} onOpen={vi.fn()} />);

    expect(screen.getByRole('columnheader', { name: 'Продавець' })).toBeInTheDocument();
    expect(screen.getByText('Олена')).toBeInTheDocument();
    expect(screen.getByText('Іван')).toBeInTheDocument();
  });

  it('AC-19: shows «—» when the sale has no seller', () => {
    render(<SalesTable sales={[makeSaleListItem({ sellerName: null })]} onOpen={vi.fn()} />);

    const row = screen.getAllByRole('row').find((candidate) => candidate.textContent?.includes('101'));
    expect(row).toBeDefined();
    expect(row?.textContent).toContain('—');
  });
});
