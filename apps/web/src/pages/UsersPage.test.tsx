import type { UserSummary } from '@crm/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createUser, deleteUser, getUsers, setUserPassword, updateUser } from '../api/users';
import { CurrentUserProvider } from '../auth/CurrentUserContext';
import { render } from '../test/render';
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

const renderPage = () =>
  render(
    <CurrentUserProvider user={{ id: 1, name: 'Власник', login: 'owner', role: 'OWNER' }}>
      <UsersPage />
    </CurrentUserProvider>,
  );

const openMenu = async (name: string) => {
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

    await userEvent.click(screen.getByRole('button', { name: 'Додати користувача' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Ім'я/), 'Олена');
    await userEvent.type(within(dialog).getByLabelText(/Логін/), 'olena');
    await userEvent.type(within(dialog).getByLabelText(/Пароль/), 'secret123');
    const callsBefore = vi.mocked(getUsers).mock.calls.length;
    await userEvent.click(within(dialog).getByRole('button', { name: 'Додати' }));

    expect(createUser).toHaveBeenCalledWith({ name: 'Олена', login: 'olena', password: 'secret123', role: 'SELLER' });
    expect(notifySuccess).toHaveBeenCalledWith('Користувача додано');
    await vi.waitFor(() => expect(vi.mocked(getUsers).mock.calls.length).toBeGreaterThan(callsBefore));
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('AC-24a: edits name and role', async () => {
    renderPage();
    await openMenu('Іван');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Редагувати' }));
    const dialog = await screen.findByRole('dialog');
    const nameInput = within(dialog).getByLabelText(/Ім'я/);
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, 'Іван Петренко');
    await userEvent.click(within(dialog).getByLabelText('Власник'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Зберегти' }));

    expect(updateUser).toHaveBeenCalledWith(2, { name: 'Іван Петренко', role: 'OWNER' });
    expect(notifySuccess).toHaveBeenCalledWith('Зміни збережено');
  });

  it('AC-26: sets a new password', async () => {
    renderPage();
    await openMenu('Іван');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Новий пароль' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Новий пароль/), 'newsecret1');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Зберегти' }));

    expect(setUserPassword).toHaveBeenCalledWith(2, { password: 'newsecret1' });
    expect(notifySuccess).toHaveBeenCalledWith('Пароль змінено');
  });

  it('AC-25: disables an active user', async () => {
    renderPage();
    await openMenu('Іван');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Вимкнути' }));

    expect(updateUser).toHaveBeenCalledWith(2, { isActive: false });
    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Користувача вимкнено'));
  });

  it('AC-25: enables a disabled user', async () => {
    vi.mocked(getUsers).mockResolvedValue([owner, makeUser({ isActive: false })]);
    renderPage();
    await openMenu('Іван');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Увімкнути' }));

    expect(updateUser).toHaveBeenCalledWith(2, { isActive: true });
    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Користувача увімкнено'));
  });

  it('AC-27: deletes a user after confirmation', async () => {
    renderPage();
    await openMenu('Іван');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Видалити' }));

    expect(await screen.findByText('Видалити користувача Іван? Це не можна скасувати.')).toBeInTheDocument();
    expect(deleteUser).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Видалити' }));

    await vi.waitFor(() => expect(deleteUser).toHaveBeenCalledWith(2));
    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Користувача видалено'));
  });

  it('AC-27: does not delete when the confirmation is cancelled', async () => {
    renderPage();
    await openMenu('Іван');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Видалити' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Скасувати' }));

    expect(deleteUser).not.toHaveBeenCalled();
  });

  it('AC-23: shows the API error and keeps the modal open when creating fails with 409', async () => {
    const error = new Error('Логін зайнятий');
    vi.mocked(createUser).mockRejectedValue(error);
    renderPage();
    await screen.findByText('Іван');

    await userEvent.click(screen.getByRole('button', { name: 'Додати користувача' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Ім'я/), 'Олена');
    await userEvent.type(within(dialog).getByLabelText(/Логін/), 'ivan');
    await userEvent.type(within(dialog).getByLabelText(/Пароль/), 'secret123');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Додати' }));

    await vi.waitFor(() => expect(notifyError).toHaveBeenCalledWith(error));
    expect(notifySuccess).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
