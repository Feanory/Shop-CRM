import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CurrentUser } from '@crm/shared';
import { CurrentUserProvider } from '../auth/CurrentUserContext';
import { createSupplier, getSuppliers, updateSupplier } from '../api/suppliers';
import { i18n } from '../i18n';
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

const renderPage = (user: CurrentUser = owner, language: 'en' | 'uk' = 'en') =>
  render(
    <CurrentUserProvider user={user}>
      <SuppliersPage />
    </CurrentUserProvider>,
    { language },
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

    await userEvent.click(screen.getByLabelText('Show archived'));

    await vi.waitFor(() => expect(getSuppliers).toHaveBeenLastCalledWith('all'));
  });

  it('creates a supplier in a modal and reloads the list', async () => {
    renderPage();
    await screen.findByText('Аромат ТОВ');

    await userEvent.click(screen.getByRole('button', { name: 'New supplier' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Name/), 'Косметик Опт');
    const callsBefore = vi.mocked(getSuppliers).mock.calls.length;
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add supplier' }));

    expect(createSupplier).toHaveBeenCalledWith({ name: 'Косметик Опт', phone: null, email: null, note: null });
    expect(notifySuccess).toHaveBeenCalledWith('Supplier “Косметик Опт” added');
    await vi.waitFor(() => expect(vi.mocked(getSuppliers).mock.calls.length).toBeGreaterThan(callsBefore));
  });

  it('shows the API error when saving fails', async () => {
    const error = new Error('boom');
    vi.mocked(updateSupplier).mockRejectedValue(error);
    renderPage();

    await userEvent.click(await screen.findByText('Аромат ТОВ'));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    expect(updateSupplier).toHaveBeenCalledWith(1, expect.objectContaining({ name: 'Аромат ТОВ' }));
    expect(notifyError).toHaveBeenCalledWith(error);
  });

  it('archives a supplier after confirmation', async () => {
    renderPage();

    await userEvent.click(await screen.findByText('Аромат ТОВ'));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Archive' }));

    const question = await screen.findByText(
      '“Аромат ТОВ” will disappear from the supplier list in receipts. Old receipts are kept.',
    );
    expect(updateSupplier).not.toHaveBeenCalled();
    const confirmDialog = question.closest('[role="dialog"]') as HTMLElement;
    await userEvent.click(within(confirmDialog).getByRole('button', { name: 'Archive' }));

    await vi.waitFor(() => expect(updateSupplier).toHaveBeenCalledWith(1, { isActive: false }));
    expect(notifySuccess).toHaveBeenCalledWith('Supplier moved to the archive');
  });

  it('AC-10: a SELLER sees the supplier list and the archive switch', async () => {
    renderPage(seller);

    expect(await screen.findByText('Аромат ТОВ')).toBeInTheDocument();
    expect(getSuppliers).toHaveBeenLastCalledWith('active');
    await userEvent.click(screen.getByLabelText('Show archived'));
    await vi.waitFor(() => expect(getSuppliers).toHaveBeenLastCalledWith('all'));
  });

  it('AC-10: a SELLER has no “New supplier” / “Add supplier” button', async () => {
    renderPage(seller);
    await screen.findByText('Аромат ТОВ');

    expect(screen.queryByRole('button', { name: 'New supplier' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add supplier' })).not.toBeInTheDocument();
  });

  it('AC-10: clicking a supplier row as a SELLER does not open the form', async () => {
    renderPage(seller);

    await userEvent.click(await screen.findByText('Аромат ТОВ'));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument();
    expect(updateSupplier).not.toHaveBeenCalled();
  });

  it('AC-10: a SELLER has no archive or restore controls, even for archived suppliers', async () => {
    vi.mocked(getSuppliers).mockResolvedValue([aromat, archived]);
    renderPage(seller);

    await userEvent.click(await screen.findByText('Старий склад'));
    await userEvent.click(screen.getByText('Аромат ТОВ'));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Archive' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Restore from the archive' })).not.toBeInTheDocument();
  });

  it('AC-10: an OWNER still sees “New supplier” and can open a row', async () => {
    renderPage(owner);

    await userEvent.click(await screen.findByText('Аромат ТОВ'));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New supplier' })).toBeInTheDocument();
  });

  it('shows the title and moves a supplier out of the archive with English texts', async () => {
    vi.mocked(getSuppliers).mockResolvedValue([archived]);
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Suppliers' })).toBeInTheDocument();
    await userEvent.click(await screen.findByText('Старий склад'));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'Save changes' })).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Restore from the archive' }));

    await vi.waitFor(() => expect(updateSupplier).toHaveBeenCalledWith(2, { isActive: true }));
    expect(notifySuccess).toHaveBeenCalledWith('Supplier restored from the archive');
  });

  it('saves changes with a toast', async () => {
    renderPage();

    await userEvent.click(await screen.findByText('Аромат ТОВ'));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Аромат ТОВ', { selector: 'h2' })).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Changes saved'));
  });

  it('titles the create modal "New supplier"', async () => {
    renderPage();
    await screen.findByText('Аромат ТОВ');

    await userEvent.click(screen.getByRole('button', { name: 'New supplier' }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('New supplier', { selector: 'h2' })).toBeInTheDocument();
  });

  it('renders in Ukrainian and creates a supplier with a Ukrainian toast', async () => {
    renderPage(owner, 'uk');

    expect(await screen.findByRole('heading', { name: 'Постачальники' })).toBeInTheDocument();
    expect(screen.getByLabelText('Показати архівні')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Новий постачальник' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Новий постачальник', { selector: 'h2' })).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText(/Назва/), 'Косметик Опт');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Додати постачальника' }));

    expect(notifySuccess).toHaveBeenCalledWith('Постачальника «Косметик Опт» додано');
  });

  it('archives a supplier with Ukrainian texts', async () => {
    renderPage(owner, 'uk');

    await userEvent.click(await screen.findByText('Аромат ТОВ'));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'Зберегти зміни' })).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'В архів' }));

    expect(await screen.findByText('Перенести в архів?')).toBeInTheDocument();
    const question = screen.getByText('«Аромат ТОВ» зникне зі списку вибору в накладних. Старі накладні збережуться.');
    const confirmDialog = question.closest('[role="dialog"]') as HTMLElement;
    await userEvent.click(within(confirmDialog).getByRole('button', { name: 'В архів' }));

    await vi.waitFor(() => expect(updateSupplier).toHaveBeenCalledWith(1, { isActive: false }));
    expect(notifySuccess).toHaveBeenCalledWith('Постачальника перенесено в архів');
  });

  it('restores and saves with Ukrainian texts', async () => {
    vi.mocked(getSuppliers).mockResolvedValue([archived]);
    renderPage(owner, 'uk');

    await userEvent.click(await screen.findByText('Старий склад'));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Повернути з архіву' }));

    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Постачальника повернуто з архіву'));
  });

  it('saves changes with a Ukrainian toast', async () => {
    renderPage(owner, 'uk');

    await userEvent.click(await screen.findByText('Аромат ТОВ'));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Зберегти зміни' }));

    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Зміни збережено'));
  });

  it('shows the English texts after a language switch', async () => {
    renderPage(owner, 'uk');
    await screen.findByRole('heading', { name: 'Постачальники' });

    await act(() => i18n.changeLanguage('en'));

    expect(screen.getByRole('heading', { name: 'Suppliers' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New supplier' })).toBeInTheDocument();
  });

  it('keeps a typed supplier name in the create form when the language is switched', async () => {
    renderPage();
    await screen.findByText('Аромат ТОВ');
    await userEvent.click(screen.getByRole('button', { name: 'New supplier' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Name/), 'Косметик Опт');

    await act(() => i18n.changeLanguage('uk'));

    expect(within(dialog).getByLabelText(/Назва/)).toHaveValue('Косметик Опт');
  });

  it('keeps "{{x}}" and "$t(a)" literal in the create toast', async () => {
    renderPage();
    await screen.findByText('Аромат ТОВ');

    await userEvent.click(screen.getByRole('button', { name: 'New supplier' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByLabelText(/Name/));
    await userEvent.paste('{{x}} $t(common.cancel)');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add supplier' }));

    expect(notifySuccess).toHaveBeenCalledWith('Supplier “{{x}} $t(common.cancel)” added');
  });

  it('keeps "{{x}}" and "$t(a)" literal in the archive confirmation', async () => {
    vi.mocked(getSuppliers).mockResolvedValue([makeSupplier({ name: '{{x}} $t(common.cancel)' })]);
    renderPage();

    await userEvent.click(await screen.findByText('{{x}} $t(common.cancel)'));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Archive' }));

    expect(
      await screen.findByText(
        '“{{x}} $t(common.cancel)” will disappear from the supplier list in receipts. Old receipts are kept.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Move to the archive?')).toBeInTheDocument();
  });
});
