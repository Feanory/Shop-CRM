import type { UserSummary } from '@crm/shared';
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/request';
import { createUser, deleteUser, getUsers, setUserPassword, updateUser } from '../api/users';
import { CurrentUserProvider } from '../auth/CurrentUserContext';
import { i18n } from '../i18n';
import { render } from '../test/render';
import { errorMessage } from '../utils/errorMessage';
import { notifyError, notifySuccess } from '../utils/notify';
import { UsersPage } from './UsersPage';

vi.mock('../api/users', () => ({
  getUsers: vi.fn(),
  createUser: vi.fn(),
  updateUser: vi.fn(),
  setUserPassword: vi.fn(),
  deleteUser: vi.fn(),
}));
vi.mock('../utils/notify', () => ({ notifyError: vi.fn(), notifySuccess: vi.fn() }));

const makeUser = (overrides: Partial<UserSummary> = {}): UserSummary => ({
  id: 2,
  name: 'Іван',
  login: 'ivan',
  role: 'SELLER',
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
});

const owner = makeUser({ id: 1, name: 'Власник', login: 'owner', role: 'OWNER' });
const ivan = makeUser();

const renderPage = (language: 'en' | 'uk' = 'en') =>
  render(
    <CurrentUserProvider user={{ id: 1, name: 'Власник', login: 'owner', role: 'OWNER' }}>
      <UsersPage />
    </CurrentUserProvider>,
    { language },
  );

const openMenu = async (name: string) => {
  await userEvent.click(await screen.findByRole('button', { name: `Actions: ${name}` }));
};

const openMenu2 = async (name: string) => {
  await userEvent.click(await screen.findByRole('button', { name: `Дії: ${name}` }));
};

beforeEach(() => {
  vi.mocked(getUsers).mockReset().mockResolvedValue([owner, ivan]);
  vi.mocked(createUser).mockReset().mockResolvedValue(ivan);
  vi.mocked(updateUser).mockReset().mockResolvedValue(ivan);
  vi.mocked(setUserPassword)
    .mockReset()
    .mockResolvedValue({ ok: true } as never);
  vi.mocked(deleteUser)
    .mockReset()
    .mockResolvedValue({ ok: true } as never);
  vi.mocked(notifyError).mockReset();
  vi.mocked(notifySuccess).mockReset();
});

describe('UsersPage', () => {
  it('AC-21: loads and lists users', async () => {
    renderPage();

    expect(await screen.findByText('Іван')).toBeInTheDocument();
    expect(screen.getByText('ivan')).toBeInTheDocument();
    expect(getUsers).toHaveBeenCalled();
  });

  it('AC-22: creates a user in a modal and reloads the list', async () => {
    renderPage();
    await screen.findByText('Іван');

    await userEvent.click(screen.getByRole('button', { name: 'Add user' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Name/), 'Олена');
    await userEvent.type(within(dialog).getByLabelText(/Login/), 'olena');
    await userEvent.type(within(dialog).getByLabelText(/Password/), 'secret123');
    const callsBefore = vi.mocked(getUsers).mock.calls.length;
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add' }));

    expect(createUser).toHaveBeenCalledWith({ name: 'Олена', login: 'olena', password: 'secret123', role: 'SELLER' });
    expect(notifySuccess).toHaveBeenCalledWith('User added');
    await vi.waitFor(() => expect(vi.mocked(getUsers).mock.calls.length).toBeGreaterThan(callsBefore));
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('AC-24a: edits name and role', async () => {
    renderPage();
    await openMenu('Іван');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog');
    const nameInput = within(dialog).getByLabelText(/Name/);
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, 'Іван Петренко');
    await userEvent.click(within(dialog).getByLabelText('Owner'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));

    expect(updateUser).toHaveBeenCalledWith(2, { name: 'Іван Петренко', role: 'OWNER' });
    expect(notifySuccess).toHaveBeenCalledWith('Changes saved');
  });

  it('AC-26: sets a new password', async () => {
    renderPage();
    await openMenu('Іван');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'New password' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/New password/), 'newsecret1');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));

    expect(setUserPassword).toHaveBeenCalledWith(2, { password: 'newsecret1' });
    expect(notifySuccess).toHaveBeenCalledWith('Password changed');
  });

  it('AC-25: disables an active user', async () => {
    renderPage();
    await openMenu('Іван');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Disable' }));

    expect(updateUser).toHaveBeenCalledWith(2, { isActive: false });
    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('User disabled'));
  });

  it('AC-25: enables a disabled user', async () => {
    vi.mocked(getUsers).mockResolvedValue([owner, makeUser({ isActive: false })]);
    renderPage();
    await openMenu('Іван');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Enable' }));

    expect(updateUser).toHaveBeenCalledWith(2, { isActive: true });
    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('User enabled'));
  });

  it('AC-27: deletes a user after confirmation', async () => {
    renderPage();
    await openMenu('Іван');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }));

    expect(await screen.findByText('Delete the user Іван? This cannot be undone.')).toBeInTheDocument();
    expect(deleteUser).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await vi.waitFor(() => expect(deleteUser).toHaveBeenCalledWith(2));
    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('User deleted'));
  });

  it('AC-27: does not delete when the confirmation is cancelled', async () => {
    renderPage();
    await openMenu('Іван');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(deleteUser).not.toHaveBeenCalled();
  });

  it('AC-23: shows the API error and keeps the modal open when creating fails with 409', async () => {
    const error = new Error('Логін зайнятий');
    vi.mocked(createUser).mockRejectedValue(error);
    renderPage();
    await screen.findByText('Іван');

    await userEvent.click(screen.getByRole('button', { name: 'Add user' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Name/), 'Олена');
    await userEvent.type(within(dialog).getByLabelText(/Login/), 'ivan');
    await userEvent.type(within(dialog).getByLabelText(/Password/), 'secret123');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add' }));

    await vi.waitFor(() => expect(notifyError).toHaveBeenCalledWith(error));
    expect(notifySuccess).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('shows the title, the add button and the table texts in English', async () => {
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Users' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add user' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Login' })).toBeInTheDocument();
    expect(screen.queryByText('Користувачі')).not.toBeInTheDocument();
  });

  it('titles the modals "New user" and "New password" and the edit modal with the name', async () => {
    renderPage();
    await screen.findByText('Іван');

    await userEvent.click(screen.getByRole('button', { name: 'Add user' }));
    expect(within(await screen.findByRole('dialog')).getByText('New user', { selector: 'h2' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await openMenu('Іван');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    expect(within(await screen.findByRole('dialog')).getByText('Іван', { selector: 'h2' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await openMenu('Іван');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'New password' }));
    expect(within(await screen.findByRole('dialog')).getByText('New password', { selector: 'h2' })).toBeInTheDocument();
  });

  it('asks "Delete the user?" before deleting', async () => {
    renderPage();
    await openMenu('Іван');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }));

    expect(await screen.findByText('Delete the user?')).toBeInTheDocument();
  });

  it('AC-15: shows the English login rule for login "a"', async () => {
    renderPage();
    await screen.findByText('Іван');

    await userEvent.click(screen.getByRole('button', { name: 'Add user' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Name/), 'Олена');
    await userEvent.type(within(dialog).getByLabelText(/Login/), 'a');
    await userEvent.type(within(dialog).getByLabelText(/Password/), 'secret123');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add' }));

    expect(within(dialog).getByText('Login: 3–32 characters, Latin letters, digits, . _ -')).toBeInTheDocument();
    expect(createUser).not.toHaveBeenCalled();
  });

  it('AC-15: shows the Ukrainian login rule for login "a"', async () => {
    renderPage('uk');
    await screen.findByText('Іван');

    await userEvent.click(screen.getByRole('button', { name: 'Додати користувача' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Ім'я/), 'Олена');
    await userEvent.type(within(dialog).getByLabelText(/Логін/), 'a');
    await userEvent.type(within(dialog).getByLabelText(/Пароль/), 'secret123');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Додати' }));

    expect(within(dialog).getByText('Логін: 3–32 символи, латиниця, цифри, . _ -')).toBeInTheDocument();
    expect(createUser).not.toHaveBeenCalled();
  });

  it.each([
    ['en', 'Login: 3–32 characters, Latin letters, digits, . _ -'],
    ['uk', 'Логін: 3–32 символи, латиниця, цифри, . _ -'],
  ] as const)('AC-15: an API rejection LOGIN_INVALID reaches notifyError and reads in %s', async (language, text) => {
    const error = new ApiError('Bad Request', 400);
    error.code = 'LOGIN_INVALID';
    vi.mocked(createUser).mockRejectedValue(error);
    renderPage(language);
    await screen.findByText('Іван');

    await userEvent.click(screen.getByRole('button', { name: language === 'en' ? 'Add user' : 'Додати користувача' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(language === 'en' ? /Name/ : /Ім'я/), 'Олена');
    await userEvent.type(within(dialog).getByLabelText(language === 'en' ? /Login/ : /Логін/), 'olena');
    await userEvent.type(within(dialog).getByLabelText(language === 'en' ? /Password/ : /Пароль/), 'secret123');
    await userEvent.click(within(dialog).getByRole('button', { name: language === 'en' ? 'Add' : 'Додати' }));

    await vi.waitFor(() => expect(notifyError).toHaveBeenCalledWith(error));
    expect(createUser).toHaveBeenCalledWith({ name: 'Олена', login: 'olena', password: 'secret123', role: 'SELLER' });
    expect(errorMessage(error)).toBe(text);
  });

  it('renders in Ukrainian and creates a user with a Ukrainian toast', async () => {
    renderPage('uk');

    expect(await screen.findByRole('heading', { name: 'Користувачі' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Додати користувача' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Новий користувач', { selector: 'h2' })).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText(/Ім'я/), 'Олена');
    await userEvent.type(within(dialog).getByLabelText(/Логін/), 'olena');
    await userEvent.type(within(dialog).getByLabelText(/Пароль/), 'secret123');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Додати' }));

    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Користувача додано'));
  });

  it('edits, sets a password and toggles with Ukrainian texts', async () => {
    renderPage('uk');
    await openMenu2('Іван');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Редагувати' }));
    let dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Зберегти' }));
    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Зміни збережено'));
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await openMenu2('Іван');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Новий пароль' }));
    dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Новий пароль', { selector: 'h2' })).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText(/Новий пароль/), 'newsecret1');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Зберегти' }));
    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Пароль змінено'));
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await openMenu2('Іван');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Вимкнути' }));
    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Користувача вимкнено'));
  });

  it('enables a user with a Ukrainian toast', async () => {
    vi.mocked(getUsers).mockResolvedValue([owner, makeUser({ isActive: false })]);
    renderPage('uk');
    await openMenu2('Іван');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Увімкнути' }));

    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Користувача увімкнено'));
  });

  it('deletes a user with Ukrainian texts', async () => {
    renderPage('uk');
    await openMenu2('Іван');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Видалити' }));

    expect(await screen.findByText('Видалити користувача?')).toBeInTheDocument();
    expect(screen.getByText('Видалити користувача Іван? Це не можна скасувати.')).toBeInTheDocument();
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Видалити' }));

    await vi.waitFor(() => expect(deleteUser).toHaveBeenCalledWith(2));
    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Користувача видалено'));
  });

  it('shows the Ukrainian texts after a language switch', async () => {
    renderPage();
    await screen.findByRole('heading', { name: 'Users' });

    await act(() => i18n.changeLanguage('uk'));

    expect(screen.getByRole('heading', { name: 'Користувачі' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Додати користувача' })).toBeInTheDocument();
  });

  it('keeps typed values in the create form when the language is switched', async () => {
    renderPage();
    await screen.findByText('Іван');
    await userEvent.click(screen.getByRole('button', { name: 'Add user' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Name/), 'Олена');
    await userEvent.type(within(dialog).getByLabelText(/Login/), 'olena');

    await act(() => i18n.changeLanguage('uk'));

    expect(within(dialog).getByLabelText(/Ім'я/)).toHaveValue('Олена');
    expect(within(dialog).getByLabelText(/Логін/)).toHaveValue('olena');
  });

  it('keeps "{{x}}" and "$t(a)" literal in the delete confirmation', async () => {
    vi.mocked(getUsers).mockResolvedValue([owner, makeUser({ name: '{{x}} $t(common.cancel)' })]);
    renderPage();
    await openMenu('{{x}} $t(common.cancel)');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }));

    expect(
      await screen.findByText('Delete the user {{x}} $t(common.cancel)? This cannot be undone.'),
    ).toBeInTheDocument();
  });
});
