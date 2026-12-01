import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CurrentUser } from '@crm/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { changeOwnPassword, getMe, login, logout } from './api/auth';
import { setUnauthorizedHandler } from './api/request';
import { render } from './test/render';
import { notifyError, notifySuccess } from './utils/notify';

vi.mock('./api/auth', () => ({
  getMe: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  changeOwnPassword: vi.fn(),
}));
vi.mock('./api/request', () => ({ setUnauthorizedHandler: vi.fn(), request: vi.fn() }));
vi.mock('./utils/notify', () => ({ notifyError: vi.fn(), notifySuccess: vi.fn() }));

const owner: CurrentUser = { id: 1, name: 'Олена Власниця', login: 'olena', role: 'OWNER' };
const EXPIRED = 'Сесія закінчилась, увійдіть знову';

const lastUnauthorizedHandler = () => {
  const calls = vi.mocked(setUnauthorizedHandler).mock.calls;
  return calls[calls.length - 1][0];
};

beforeEach(() => {
  vi.mocked(getMe).mockReset().mockResolvedValue(owner);
  vi.mocked(login).mockReset().mockResolvedValue(owner);
  vi.mocked(setUnauthorizedHandler).mockReset();
  vi.mocked(logout).mockReset().mockResolvedValue({ ok: true });
  vi.mocked(changeOwnPassword).mockReset().mockResolvedValue({ ok: true });
  vi.mocked(notifyError).mockReset();
  vi.mocked(notifySuccess).mockReset();
});

// Pages are tested on their own; here we only check that the menu switches them.
vi.mock('./pages/PosPage', () => ({ PosPage: () => <p>pos page</p> }));
vi.mock('./pages/ProductsPage', () => ({ ProductsPage: () => <p>products page</p> }));
vi.mock('./pages/ReportsPage', () => ({ ReportsPage: () => <p>reports page</p> }));
vi.mock('./pages/SalesPage', () => ({ SalesPage: () => <p>sales page</p> }));
vi.mock('./pages/ReceiptsPage', () => ({ ReceiptsPage: () => <p>receipts page</p> }));
vi.mock('./pages/StocktakesPage', () => ({ StocktakesPage: () => <p>stocktakes page</p> }));
vi.mock('./pages/SuppliersPage', () => ({ SuppliersPage: () => <p>suppliers page</p> }));
vi.mock('./pages/UsersPage', () => ({ UsersPage: () => <p>users page</p> }));

describe('App', () => {
  it('shows the store name and opens the checkout first', async () => {
    render(<App />);

    expect(await screen.findByText('pos page')).toBeInTheDocument();
    expect(screen.getByText('Магазин косметики')).toBeInTheDocument();
  });

  it('AC-1: has a «Продажі» tab between «Каса» and «Товари» that opens the sales page', async () => {
    render(<App />);
    await screen.findByText('pos page');

    const labels = ['Каса', 'Продажі', 'Товари'].map((label) => screen.getByText(label));
    expect(labels[0].compareDocumentPosition(labels[1]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(labels[1].compareDocumentPosition(labels[2]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await userEvent.click(screen.getByText('Продажі'));
    expect(screen.getByText('sales page')).toBeInTheDocument();
    expect(screen.queryByText('pos page')).not.toBeInTheDocument();
  });

  it('switches pages from the menu', async () => {
    render(<App />);
    await screen.findByText('pos page');

    await userEvent.click(screen.getByText('Товари'));
    expect(screen.getByText('products page')).toBeInTheDocument();

    await userEvent.click(screen.getByText('Прихід'));
    expect(screen.getByText('receipts page')).toBeInTheDocument();

    await userEvent.click(screen.getByText('Ревізія'));
    expect(screen.getByText('stocktakes page')).toBeInTheDocument();

    await userEvent.click(screen.getByText('Постачальники'));
    expect(screen.getByText('suppliers page')).toBeInTheDocument();

    await userEvent.click(screen.getByText('Звіти'));
    expect(screen.getByText('reports page')).toBeInTheDocument();
    expect(screen.queryByText('pos page')).not.toBeInTheDocument();
  });

  it('AC-1: shows the loading overlay and no login page or shell while getMe is pending', () => {
    vi.mocked(getMe).mockReturnValue(new Promise(() => {}));
    render(<App />);

    expect(screen.queryByLabelText('Логін')).not.toBeInTheDocument();
    expect(screen.queryByText('Каса')).not.toBeInTheDocument();
    expect(document.querySelector('.mantine-LoadingOverlay-root')).toBeInTheDocument();
  });

  it('AC-1: shows the shell with «Каса» and the user name in the header when getMe succeeds', async () => {
    render(<App />);

    expect(await screen.findByText('pos page')).toBeInTheDocument();
    expect(screen.getByText('Каса')).toBeInTheDocument();
    expect(screen.getByText('Олена Власниця')).toBeInTheDocument();
    expect(screen.queryByLabelText('Логін')).not.toBeInTheDocument();
  });

  it('AC-1: shows the login page without the expired alert when getMe returns 401', async () => {
    vi.mocked(getMe).mockRejectedValue(new Error('Потрібен вхід'));
    render(<App />);

    expect(await screen.findByLabelText('Логін')).toBeInTheDocument();
    expect(screen.queryByText(EXPIRED)).not.toBeInTheDocument();
    expect(screen.queryByText('pos page')).not.toBeInTheDocument();
  });

  it('AC-1: after a successful login shows «Каса» and the user name', async () => {
    vi.mocked(getMe).mockRejectedValue(new Error('Потрібен вхід'));
    render(<App />);

    await userEvent.type(await screen.findByLabelText('Логін'), 'olena');
    await userEvent.type(screen.getByLabelText('Пароль'), 'secret-123');
    await userEvent.click(screen.getByRole('button', { name: 'Увійти' }));

    expect(await screen.findByText('pos page')).toBeInTheDocument();
    expect(screen.getByText('Каса')).toBeInTheDocument();
    expect(screen.getByText('Олена Власниця')).toBeInTheDocument();
    expect(login).toHaveBeenCalledWith({ login: 'olena', password: 'secret-123' });
  });

  it('AC-6: the registered unauthorized handler swaps the shell for the login page with the expired alert', async () => {
    render(<App />);
    await screen.findByText('pos page');

    act(() => lastUnauthorizedHandler()());

    expect(await screen.findByText(EXPIRED)).toBeInTheDocument();
    expect(screen.getByLabelText('Логін')).toBeInTheDocument();
    expect(screen.queryByText('pos page')).not.toBeInTheDocument();
  });

  it('AC-6: logging in again after expiry shows the shell without the alert', async () => {
    render(<App />);
    await screen.findByText('pos page');
    act(() => lastUnauthorizedHandler()());

    await userEvent.type(await screen.findByLabelText('Логін'), 'olena');
    await userEvent.type(screen.getByLabelText('Пароль'), 'secret-123');
    await userEvent.click(screen.getByRole('button', { name: 'Увійти' }));

    expect(await screen.findByText('pos page')).toBeInTheDocument();
    expect(screen.queryByText(EXPIRED)).not.toBeInTheDocument();
  });

  it('AC-5: the header user menu has «Змінити пароль» and «Вийти»', async () => {
    render(<App />);
    await screen.findByText('pos page');

    await userEvent.click(screen.getByText('Олена Власниця'));

    expect(await screen.findByRole('menuitem', { name: /Змінити пароль/ })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Вийти/ })).toBeInTheDocument();
  });

  it('AC-5: «Вийти» calls logout and shows the plain login page without the alert or notifications', async () => {
    render(<App />);
    await screen.findByText('pos page');

    await userEvent.click(screen.getByText('Олена Власниця'));
    await userEvent.click(await screen.findByRole('menuitem', { name: /Вийти/ }));

    expect(await screen.findByLabelText('Логін')).toBeInTheDocument();
    expect(logout).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(EXPIRED)).not.toBeInTheDocument();
    expect(screen.queryByText('pos page')).not.toBeInTheDocument();
    expect(notifyError).not.toHaveBeenCalled();
    expect(notifySuccess).not.toHaveBeenCalled();
  });

  it('AC-5: «Вийти» still shows the plain login page when logout rejects with 401', async () => {
    vi.mocked(logout).mockRejectedValue(new Error('Потрібен вхід'));
    render(<App />);
    await screen.findByText('pos page');

    await userEvent.click(screen.getByText('Олена Власниця'));
    await userEvent.click(await screen.findByRole('menuitem', { name: /Вийти/ }));

    expect(await screen.findByLabelText('Логін')).toBeInTheDocument();
    expect(screen.queryByText(EXPIRED)).not.toBeInTheDocument();
    expect(notifyError).not.toHaveBeenCalled();
    expect(notifySuccess).not.toHaveBeenCalled();
  });

  it('AC-29: «Змінити пароль» opens a modal with the form', async () => {
    render(<App />);
    await screen.findByText('pos page');

    await userEvent.click(screen.getByText('Олена Власниця'));
    await userEvent.click(await screen.findByRole('menuitem', { name: /Змінити пароль/ }));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText('Поточний пароль')).toBeInTheDocument();
    expect(screen.getByLabelText('Новий пароль')).toBeInTheDocument();
    expect(screen.getByLabelText('Повторіть новий пароль')).toBeInTheDocument();
  });

  it('AC-29: submitting calls changeOwnPassword, notifies success and closes the modal', async () => {
    render(<App />);
    await screen.findByText('pos page');
    await userEvent.click(screen.getByText('Олена Власниця'));
    await userEvent.click(await screen.findByRole('menuitem', { name: /Змінити пароль/ }));

    await userEvent.type(await screen.findByLabelText('Поточний пароль'), 'old-pass-1');
    await userEvent.type(screen.getByLabelText('Новий пароль'), 'new-pass-123');
    await userEvent.type(screen.getByLabelText('Повторіть новий пароль'), 'new-pass-123');
    await userEvent.click(screen.getByRole('button', { name: 'Зберегти' }));

    expect(changeOwnPassword).toHaveBeenCalledWith({ currentPassword: 'old-pass-1', newPassword: 'new-pass-123' });
    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Пароль змінено'));
    await vi.waitFor(() => expect(screen.queryByLabelText('Поточний пароль')).not.toBeInTheDocument());
  });

  it('AC-10: an OWNER sees «Користувачі» in the nav and it opens the users page', async () => {
    render(<App />);
    await screen.findByText('pos page');

    await userEvent.click(screen.getByText('Користувачі'));

    expect(screen.getByText('users page')).toBeInTheDocument();
    expect(screen.queryByText('pos page')).not.toBeInTheDocument();
  });

  it('AC-21: a SELLER has no «Користувачі» nav item', async () => {
    vi.mocked(getMe).mockResolvedValue({ id: 2, name: 'Іра Продавець', login: 'ira', role: 'SELLER' });
    render(<App />);
    await screen.findByText('pos page');

    expect(screen.getByText('Каса')).toBeInTheDocument();
    expect(screen.queryByText('Користувачі')).not.toBeInTheDocument();
  });

  it('AC-29: a rejected change notifies the error and keeps the modal open', async () => {
    const error = new Error('Невірний поточний пароль');
    vi.mocked(changeOwnPassword).mockRejectedValue(error);
    render(<App />);
    await screen.findByText('pos page');
    await userEvent.click(screen.getByText('Олена Власниця'));
    await userEvent.click(await screen.findByRole('menuitem', { name: /Змінити пароль/ }));

    await userEvent.type(await screen.findByLabelText('Поточний пароль'), 'wrong-pass');
    await userEvent.type(screen.getByLabelText('Новий пароль'), 'new-pass-123');
    await userEvent.type(screen.getByLabelText('Повторіть новий пароль'), 'new-pass-123');
    await userEvent.click(screen.getByRole('button', { name: 'Зберегти' }));

    await vi.waitFor(() => expect(notifyError).toHaveBeenCalledWith(error));
    expect(notifySuccess).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Поточний пароль')).toBeInTheDocument();
  });

  const navLabels = () =>
    Array.from(document.querySelectorAll('.mantine-NavLink-label')).map((node) => node.textContent);

  it('AC-10: a SELLER nav is exactly «Каса», «Продажі», «Товари», «Постачальники», «Звіти»', async () => {
    vi.mocked(getMe).mockResolvedValue({ id: 2, name: 'Іра Продавець', login: 'ira', role: 'SELLER' });
    render(<App />);
    await screen.findByText('pos page');

    expect(navLabels()).toEqual(['Каса', 'Продажі', 'Товари', 'Постачальники', 'Звіти']);
    expect(screen.queryByText('Прихід')).not.toBeInTheDocument();
    expect(screen.queryByText('Ревізія')).not.toBeInTheDocument();
    expect(screen.queryByText('Користувачі')).not.toBeInTheDocument();
  });

  it('AC-10: a SELLER can open «Постачальники»', async () => {
    vi.mocked(getMe).mockResolvedValue({ id: 2, name: 'Іра Продавець', login: 'ira', role: 'SELLER' });
    render(<App />);
    await screen.findByText('pos page');

    await userEvent.click(screen.getByText('Постачальники'));

    expect(screen.getByText('suppliers page')).toBeInTheDocument();
  });

  it('AC-10: an OWNER nav has all eight items', async () => {
    render(<App />);
    await screen.findByText('pos page');

    expect(navLabels()).toEqual([
      'Каса',
      'Продажі',
      'Товари',
      'Прихід',
      'Ревізія',
      'Постачальники',
      'Звіти',
      'Користувачі',
    ]);
  });
});
