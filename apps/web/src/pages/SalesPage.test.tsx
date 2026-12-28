import type { SaleDetail, SaleListItem, SaleReturn } from '@crm/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSaleReturn, getSale, getSales, updateSaleChannel } from '../api/sales';
import { render } from '../test/render';
import { notifyError, notifySuccess } from '../utils/notify';
import { SalesPage } from './SalesPage';

vi.mock('../api/sales', () => ({
  createSaleReturn: vi.fn(),
  getSale: vi.fn(),
  getSales: vi.fn(),
  updateSaleChannel: vi.fn(),
}));
vi.mock('../utils/notify', () => ({ notifyError: vi.fn(), notifySuccess: vi.fn() }));

const listItem: SaleListItem = {
  id: 101,
  createdAt: '2026-11-30T10:05:00.000Z',
  source: 'POS',
  channel: 'INSTAGRAM',
  total: '300.00',
  paymentMethod: 'CARD',
  returnStatus: 'NONE',
  sellerName: null,
};

const saleDetail: SaleDetail = {
  id: 101,
  createdAt: '2026-11-30T10:05:00.000Z',
  source: 'POS',
  channel: 'INSTAGRAM',
  surcharge: '0.00',
  subtotal: '300.00',
  discount: '0.00',
  total: '300.00',
  paymentMethod: 'CARD',
  fiscalStatus: 'FISCALIZED',
  fiscalId: 'fid-1',
  sellerName: null,
  customerPhone: null,
  returnStatus: 'NONE',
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
  ],
  returns: [],
};

const makeReturn = (overrides: Partial<SaleReturn> = {}): SaleReturn => ({
  id: 7,
  saleId: 101,
  createdAt: '2026-11-30T11:00:00.000Z',
  total: '300.00',
  paymentMethod: 'CARD',
  fiscalStatus: 'FISCALIZED',
  fiscalId: 'ret-1',
  userName: null,
  comment: null,
  items: [{ saleItemId: 1, productName: 'Крем', quantity: 2, amount: '300.00' }],
  ...overrides,
});

beforeEach(() => {
  // Fake only Date so that "today" is fixed; timers stay real for userEvent.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 30, 12, 0, 0));
  vi.mocked(getSales).mockReset().mockResolvedValue([listItem]);
  vi.mocked(getSale).mockReset().mockResolvedValue(saleDetail);
  vi.mocked(createSaleReturn).mockReset().mockResolvedValue(makeReturn());
  vi.mocked(notifyError).mockReset();
  vi.mocked(notifySuccess).mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

// Page contract for the implementer:
// - date field: TextInput type="date", label "Date"
// - search field: TextInput, label "Sale number", digits only; button "Find"; Enter also searches
// - back button: "Back to the list" (accessible name contains it)
const dateInput = () => screen.getByLabelText('Date') as HTMLInputElement;
const searchInput = () => screen.getByLabelText('Sale number') as HTMLInputElement;

const openCard = async () => {
  await userEvent.click(await screen.findByText('101'));
  await screen.findByText('Sale #101');
};

const openReturnForm = async () => {
  await openCard();
  await userEvent.click(screen.getByRole('button', { name: 'Return' }));
  return screen.findByRole('dialog');
};

describe('SalesPage', () => {
  it('AC-1: loads the list for today by default and shows the sales', async () => {
    render(<SalesPage />);

    expect(await screen.findByText('101')).toBeInTheDocument();
    expect(getSales).toHaveBeenCalledWith('2026-11-30');
    expect(dateInput().value).toBe('2026-11-30');
  });

  it('AC-1: reloads the list when the date changes', async () => {
    render(<SalesPage />);
    await screen.findByText('101');

    await userEvent.clear(dateInput());
    await userEvent.type(dateInput(), '2026-11-15');

    await waitFor(() => expect(getSales).toHaveBeenLastCalledWith('2026-11-15'));
  });

  it('AC-1: opens the card when a row is clicked', async () => {
    render(<SalesPage />);

    await openCard();

    expect(getSale).toHaveBeenCalledWith(101);
    expect(screen.getByRole('button', { name: 'Return' })).toBeInTheDocument();
  });

  it('AC-2: finds a sale by number with the button and keeps the date', async () => {
    render(<SalesPage />);
    await screen.findByText('101');

    await userEvent.type(searchInput(), '101');
    await userEvent.click(screen.getByRole('button', { name: 'Find' }));

    expect(await screen.findByText('Sale #101')).toBeInTheDocument();
    expect(getSale).toHaveBeenCalledWith(101);

    await userEvent.click(screen.getByRole('button', { name: /Back to the list/ }));
    expect(await screen.findByLabelText('Date')).toBeInTheDocument();
    expect(dateInput().value).toBe('2026-11-30');
  });

  it('AC-2: finds a sale by number with Enter', async () => {
    render(<SalesPage />);
    await screen.findByText('101');

    await userEvent.type(searchInput(), '101{Enter}');

    expect(await screen.findByText('Sale #101')).toBeInTheDocument();
    expect(getSale).toHaveBeenCalledWith(101);
  });

  it('AC-2: the search field accepts only digits', async () => {
    render(<SalesPage />);
    await screen.findByText('101');

    await userEvent.type(searchInput(), '1a0-b1');

    expect(searchInput().value).toBe('101');
  });

  it('AC-2: shows the server error when the sale is not found and stays on the list', async () => {
    const error = new Error('Чек №999 не знайдено');
    vi.mocked(getSale).mockRejectedValue(error);
    render(<SalesPage />);
    await screen.findByText('101');

    await userEvent.type(searchInput(), '999{Enter}');

    await waitFor(() => expect(notifyError).toHaveBeenCalledWith(error));
    expect(screen.queryByText(/Sale #999/)).not.toBeInTheDocument();
    expect(screen.getByLabelText('Date')).toBeInTheDocument();
  });

  it('AC-2: "Back to the list" goes back from the card to the list', async () => {
    render(<SalesPage />);
    await openCard();

    await userEvent.click(screen.getByRole('button', { name: /Back to the list/ }));

    expect(await screen.findByLabelText('Date')).toBeInTheDocument();
    expect(screen.queryByText('Sale #101')).not.toBeInTheDocument();
  });

  it('AC-4: a successful return shows the amount, closes the form and reloads card and list', async () => {
    render(<SalesPage />);
    const dialog = await openReturnForm();
    const salesCalls = vi.mocked(getSales).mock.calls.length;
    const saleCalls = vi.mocked(getSale).mock.calls.length;

    await userEvent.click(within(dialog).getByRole('button', { name: 'Return all' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));

    await waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Return of 300.00 UAH completed'));
    expect(createSaleReturn).toHaveBeenCalledWith(101, { items: [{ saleItemId: 1, quantity: 2 }] });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(vi.mocked(getSale).mock.calls.length).toBeGreaterThan(saleCalls));
    await waitFor(() => expect(vi.mocked(getSales).mock.calls.length).toBeGreaterThan(salesCalls));
    expect(notifyError).not.toHaveBeenCalled();
  });

  it('AC-20: warns that the return receipt was not fiscalized', async () => {
    vi.mocked(createSaleReturn).mockResolvedValue(makeReturn({ fiscalStatus: 'FAILED', fiscalId: null }));
    render(<SalesPage />);
    const dialog = await openReturnForm();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Return all' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));

    await waitFor(() =>
      expect(notifySuccess).toHaveBeenCalledWith(
        'Return of 300.00 UAH completed. The return receipt was not fiscalized',
      ),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('AC-4: a failed return shows the error and keeps the form open', async () => {
    const error = new Error('Недостатньо товару для повернення');
    vi.mocked(createSaleReturn).mockRejectedValue(error);
    render(<SalesPage />);
    const dialog = await openReturnForm();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Return all' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));

    await waitFor(() => expect(notifyError).toHaveBeenCalledWith(error));
    expect(notifySuccess).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm' })).toBeInTheDocument();
  });

  it('AC-4: success notice is shown and the form closes when reloading the card fails afterwards', async () => {
    const reloadError = new Error('Не вдалося завантажити чек');
    render(<SalesPage />);
    const dialog = await openReturnForm();
    vi.mocked(getSale).mockReset().mockRejectedValue(reloadError);

    await userEvent.click(within(dialog).getByRole('button', { name: 'Return all' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));

    await waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Return of 300.00 UAH completed'));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(notifyError).toHaveBeenCalledWith(reloadError));
    expect(createSaleReturn).toHaveBeenCalledTimes(1);
  });

  it('AC-20: not-fiscalized notice is still shown when reloading the card fails afterwards', async () => {
    const reloadError = new Error('Не вдалося завантажити чек');
    vi.mocked(createSaleReturn).mockResolvedValue(makeReturn({ fiscalStatus: 'FAILED', fiscalId: null }));
    render(<SalesPage />);
    const dialog = await openReturnForm();
    vi.mocked(getSale).mockReset().mockRejectedValue(reloadError);

    await userEvent.click(within(dialog).getByRole('button', { name: 'Return all' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));

    await waitFor(() =>
      expect(notifySuccess).toHaveBeenCalledWith(
        'Return of 300.00 UAH completed. The return receipt was not fiscalized',
      ),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(notifyError).toHaveBeenCalledWith(reloadError));
  });

  it('shows the list in Ukrainian', async () => {
    render(<SalesPage />, { language: 'uk' });

    expect(await screen.findByRole('heading', { name: 'Продажі' })).toBeInTheDocument();
    expect(screen.getByLabelText('Дата')).toBeInTheDocument();
    expect(screen.getByLabelText('Номер чека')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Знайти' })).toBeInTheDocument();
    expect(await screen.findByText('101')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Оплата' })).toBeInTheDocument();
    expect(screen.getByText('Каса')).toBeInTheDocument();
  });

  it('shows the card, the back button and the return modal in Ukrainian', async () => {
    render(<SalesPage />, { language: 'uk' });
    await userEvent.click(await screen.findByText('101'));

    expect(await screen.findByText('Чек № 101')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /До списку/ })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Повернення' }));
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).getByText('Повернення')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Крем (макс. 2)')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Підтвердити' })).toBeDisabled();
  });
});

describe('SalesPage sales channel', () => {
  const openCard = async (sale: SaleDetail) => {
    vi.mocked(getSales).mockReset().mockResolvedValue([listItem]);
    vi.mocked(getSale).mockReset().mockResolvedValue(sale);
    render(<SalesPage />);
    await userEvent.click(await screen.findByText('101'));
  };

  it('AC-12, AC-13: an old sale shows "Not specified" and gets a channel; the list is read again', async () => {
    vi.mocked(updateSaleChannel)
      .mockReset()
      .mockResolvedValue({ ...saleDetail, channel: 'HOROSHOP' });
    await openCard({ ...saleDetail, channel: null });

    const select = await screen.findByRole('combobox', { name: 'Channel' });
    expect(select).toHaveAttribute('placeholder', 'Not specified');
    await userEvent.click(select);
    await userEvent.click(await screen.findByRole('option', { name: 'Horoshop' }));

    expect(updateSaleChannel).toHaveBeenCalledWith(101, { channel: 'HOROSHOP' });
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Channel' })).toHaveValue('Horoshop'));
    expect(notifySuccess).toHaveBeenCalledWith('Channel of sale #101: Horoshop');
    expect(getSales).toHaveBeenCalledTimes(2);
  });

  it('AC-13: an answer that arrives after going back does not open the card again', async () => {
    let answer: (sale: SaleDetail) => void = () => {};
    vi.mocked(updateSaleChannel)
      .mockReset()
      .mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await openCard(saleDetail);
    await userEvent.click(await screen.findByRole('combobox', { name: 'Channel' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Horoshop' }));
    await userEvent.click(screen.getByRole('button', { name: 'Back to the list' }));

    answer({ ...saleDetail, channel: 'HOROSHOP' });

    await waitFor(() => expect(getSales).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('combobox', { name: 'Channel' })).not.toBeInTheDocument();
  });

  it('AC-12, AC-13: an imported sale has no channel picker; the surcharge is shown only above 0', async () => {
    await openCard({ ...saleDetail, source: 'IMPORT', channel: null, returnable: false });

    expect(await screen.findByText('Channel: Not specified')).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Channel' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Surcharge/)).not.toBeInTheDocument();
  });
});
