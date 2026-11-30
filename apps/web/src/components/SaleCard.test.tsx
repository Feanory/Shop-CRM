import type { SaleDetail } from '@crm/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { formatDateTime } from '../utils/date';
import { SaleCard } from './SaleCard';

const returnedAt = '2026-11-14T12:30:00.000Z';

const makeSaleDetail = (overrides: Partial<SaleDetail> = {}): SaleDetail => ({
  id: 101,
  createdAt: '2026-11-13T10:05:00.000Z',
  source: 'POS',
  subtotal: '750.00',
  discount: '10.00',
  total: '740.00',
  paymentMethod: 'CARD',
  fiscalStatus: 'FISCALIZED',
  fiscalId: 'fid-1',
  sellerName: null,
  customerPhone: null,
  returnStatus: 'PARTIAL',
  returnable: true,
  items: [
    {
      id: 1,
      productId: 10,
      productName: 'Крем',
      sku: 'CR-1',
      quantity: 2,
      returnedQuantity: 0,
      price: '150.00',
      discount: '0.00',
      amount: '300.00',
    },
    {
      id: 2,
      productId: 11,
      productName: 'Шампунь',
      sku: 'SH-1',
      quantity: 3,
      returnedQuantity: 1,
      price: '150.00',
      discount: '10.00',
      amount: '440.00',
    },
  ],
  returns: [
    {
      id: 5,
      saleId: 101,
      createdAt: returnedAt,
      total: '146.67',
      paymentMethod: 'CARD',
      fiscalStatus: 'FAILED',
      fiscalId: null,
      comment: 'Не підійшов',
      userName: null,
      items: [{ saleItemId: 2, productName: 'Шампунь', quantity: 1, amount: '146.67' }],
    },
  ],
  ...overrides,
});

const findRow = (name: string): HTMLElement => {
  const row = screen.getAllByRole('row').find((candidate) => candidate.textContent?.includes(name));
  if (!row) throw new Error(`No table row for ${name}`);
  return row;
};

describe('SaleCard', () => {
  it('AC-3: shows sold / returned, price, discount and amount of every item', () => {
    render(<SaleCard sale={makeSaleDetail()} onReturn={vi.fn()} />);

    const cream = findRow('Крем');
    expect(within(cream).getByText(/2\s*\/\s*0/)).toBeInTheDocument();
    expect(within(cream).getByText(/300,00/)).toBeInTheDocument();

    const shampoo = findRow('Шампунь');
    expect(within(shampoo).getByText(/3\s*\/\s*1/)).toBeInTheDocument();
    expect(within(shampoo).getByText(/440,00/)).toBeInTheDocument();
    expect(within(shampoo).getByText(/10,00/)).toBeInTheDocument();
  });

  it('AC-3: lists returns with date, total, method, fiscal status and comment', () => {
    render(<SaleCard sale={makeSaleDetail()} onReturn={vi.fn()} />);

    expect(screen.getByText(formatDateTime(returnedAt))).toBeInTheDocument();
    expect(screen.getByText(/146,67/, { selector: '[data-testid="sale-return"] *' })).toBeInTheDocument();
    const entry = screen.getByTestId('sale-return');
    expect(within(entry).getByText(/Картка/)).toBeInTheDocument();
    expect(within(entry).getByText(/помилка фіскалізації/)).toBeInTheDocument();
    expect(within(entry).getByText(/Не підійшов/)).toBeInTheDocument();
  });

  it('AC-3: shows no returns block when there are none', () => {
    render(<SaleCard sale={makeSaleDetail({ returns: [], returnStatus: 'NONE' })} onReturn={vi.fn()} />);

    expect(screen.queryByTestId('sale-return')).not.toBeInTheDocument();
  });

  it('AC-1: calls onReturn from the «Повернення» button of a returnable POS sale', async () => {
    const onReturn = vi.fn();
    render(<SaleCard sale={makeSaleDetail()} onReturn={onReturn} />);

    await userEvent.click(screen.getByRole('button', { name: 'Повернення' }));

    expect(onReturn).toHaveBeenCalledTimes(1);
  });

  it('AC-13: fully returned sale has a badge and no button', () => {
    const sale = makeSaleDetail({ returnStatus: 'FULL', returnable: false });
    render(<SaleCard sale={sale} onReturn={vi.fn()} />);

    expect(screen.getByText('Повернено повністю')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Повернення' })).not.toBeInTheDocument();
  });

  it('AC-15: imported sale has no «Повернення» button', () => {
    const sale = makeSaleDetail({ source: 'IMPORT', returnable: false, returnStatus: 'NONE', returns: [] });
    render(<SaleCard sale={sale} onReturn={vi.fn()} />);

    expect(screen.getByText('Імпорт')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Повернення' })).not.toBeInTheDocument();
  });

  it('AC-17: shows «Продавець: Олена» in the header', () => {
    render(<SaleCard sale={makeSaleDetail({ sellerName: 'Олена' })} onReturn={vi.fn()} />);

    expect(screen.getByText('Продавець: Олена')).toBeInTheDocument();
  });

  it('AC-19: shows «Продавець: —» when the sale has no seller', () => {
    render(<SaleCard sale={makeSaleDetail({ sellerName: null })} onReturn={vi.fn()} />);

    expect(screen.getByText('Продавець: —')).toBeInTheDocument();
  });

  it('AC-18: shows «Провів: Іван» in a return', () => {
    const base = makeSaleDetail();
    const sale = makeSaleDetail({ returns: [{ ...base.returns[0], userName: 'Іван' }] });
    render(<SaleCard sale={sale} onReturn={vi.fn()} />);

    expect(within(screen.getByTestId('sale-return')).getByText('Провів: Іван')).toBeInTheDocument();
  });

  it('AC-19: shows «Провів: —» when the return has no author', () => {
    render(<SaleCard sale={makeSaleDetail()} onReturn={vi.fn()} />);

    expect(within(screen.getByTestId('sale-return')).getByText('Провів: —')).toBeInTheDocument();
  });
});
