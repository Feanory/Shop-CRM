import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CurrentUser } from '@crm/shared';
import { CurrentUserProvider } from '../auth/CurrentUserContext';
import { createSupplier, getSuppliers, updateSupplier } from '../api/suppliers';
import { makeSupplier } from '../test/fixtures';
import { render } from '../test/render';
import { notifyError, notifySuccess } from '../utils/notify';
import { SuppliersPage } from './SuppliersPage';

vi.mock('../api/suppliers', () => ({
  getSuppliers: vi.fn(),
  createSupplier: vi.fn(),
  updateSupplier: vi.fn(),
}));
vi.mock('../utils/notify', () => ({ notifyError: vi.fn(), notifySuccess: vi.fn() }));

const aromat = makeSupplier();
const archived = makeSupplier({ id: 2, name: 'Старий склад', isActive: false });
const owner: CurrentUser = { id: 1, name: 'Олена Власниця', login: 'olena', role: 'OWNER' };
const seller: CurrentUser = { id: 2, name: 'Іра Продавець', login: 'ira', role: 'SELLER' };

const renderPage = (user: CurrentUser = owner) =>
  render(
    <CurrentUserProvider user={user}>
      <SuppliersPage />
    </CurrentUserProvider>,
  );

beforeEach(() => {
  vi.mocked(getSuppliers).mockReset().mockResolvedValue([aromat]);
  vi.mocked(createSupplier).mockReset().mockResolvedValue(aromat);
  vi.mocked(updateSupplier).mockReset().mockResolvedValue(aromat);
  vi.mocked(notifyError).mockReset();
  vi.mocked(notifySuccess).mockReset();
});

describe('SuppliersPage', () => {
  it('loads active suppliers and can include archived ones', async () => {
    renderPage();

    expect(await screen.findByText('Аромат ТОВ')).toBeInTheDocument();
    expect(getSuppliers).toHaveBeenLastCalledWith('active');

    await userEvent.click(screen.getByLabelText('Показати архівні'));

    await vi.waitFor(() => expect(getSuppliers).toHaveBeenLastCalledWith('all'));
  });

  it('creates a supplier in a modal and reloads the list', async () => {
    renderPage();
    await screen.findByText('Аромат ТОВ');

    await userEvent.click(screen.getByRole('button', { name: 'Новий постачальник' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Назва/), 'Косметик Опт');
    const callsBefore = vi.mocked(getSuppliers).mock.calls.length;
    await userEvent.click(within(dialog).getByRole('button', { name: 'Додати постачальника' }));

    expect(createSupplier).toHaveBeenCalledWith({ name: 'Косметик Опт', phone: null, email: null, note: null });
    expect(notifySuccess).toHaveBeenCalledWith('Постачальника «Косметик Опт» додано');
    await vi.waitFor(() => expect(vi.mocked(getSuppliers).mock.calls.length).toBeGreaterThan(callsBefore));
  });

  it('shows the API error when saving fails', async () => {
    const error = new Error('boom');
    vi.mocked(updateSupplier).mockRejectedValue(error);
    renderPage();

    await userEvent.click(await screen.findByText('Аромат ТОВ'));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Зберегти зміни' }));

    expect(updateSupplier).toHaveBeenCalledWith(1, expect.objectContaining({ name: 'Аромат ТОВ' }));
    expect(notifyError).toHaveBeenCalledWith(error);
  });

  it('archives a supplier after confirmation', async () => {
    renderPage();

    await userEvent.click(await screen.findByText('Аромат ТОВ'));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'В архів' }));

    const question = await screen.findByText(/зникне зі списку вибору/);
    expect(updateSupplier).not.toHaveBeenCalled();
    const confirmDialog = question.closest('[role="dialog"]') as HTMLElement;
    await userEvent.click(within(confirmDialog).getByRole('button', { name: 'В архів' }));

    await vi.waitFor(() => expect(updateSupplier).toHaveBeenCalledWith(1, { isActive: false }));
    expect(notifySuccess).toHaveBeenCalledWith('Постачальника перенесено в архів');
  });

  it('AC-10: a SELLER sees the supplier list and the archive switch', async () => {
    renderPage(seller);

    expect(await screen.findByText('Аромат ТОВ')).toBeInTheDocument();
    expect(getSuppliers).toHaveBeenLastCalledWith('active');
    await userEvent.click(screen.getByLabelText('Показати архівні'));
    await vi.waitFor(() => expect(getSuppliers).toHaveBeenLastCalledWith('all'));
  });

  it('AC-10: a SELLER has no «Новий постачальник» / «Додати постачальника» button', async () => {
    renderPage(seller);
    await screen.findByText('Аромат ТОВ');

    expect(screen.queryByRole('button', { name: 'Новий постачальник' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Додати постачальника' })).not.toBeInTheDocument();
  });

  it('AC-10: clicking a supplier row as a SELLER does not open the form', async () => {
    renderPage(seller);

    await userEvent.click(await screen.findByText('Аромат ТОВ'));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Зберегти зміни' })).not.toBeInTheDocument();
    expect(updateSupplier).not.toHaveBeenCalled();
  });

  it('AC-10: a SELLER has no archive or restore controls, even for archived suppliers', async () => {
    vi.mocked(getSuppliers).mockResolvedValue([aromat, archived]);
    renderPage(seller);

    await userEvent.click(await screen.findByText('Старий склад'));
    await userEvent.click(screen.getByText('Аромат ТОВ'));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'В архів' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Повернути з архіву' })).not.toBeInTheDocument();
  });

  it('AC-10: an OWNER still sees «Новий постачальник» and can open a row', async () => {
    renderPage(owner);

    await userEvent.click(await screen.findByText('Аромат ТОВ'));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Новий постачальник' })).toBeInTheDocument();
  });
});
