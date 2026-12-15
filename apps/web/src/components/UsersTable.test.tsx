import type { UserSummary } from '@crm/shared';
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { i18n } from '../i18n';
import { render } from '../test/render';
import { UsersTable } from './UsersTable';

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

const renderTable = (users: UserSummary[], currentUserId = 1) => {
  const handlers = {
    onEdit: vi.fn(),
    onSetPassword: vi.fn(),
    onToggleActive: vi.fn(),
    onDelete: vi.fn(),
  };
  render(<UsersTable users={users} currentUserId={currentUserId} {...handlers} />);
  return handlers;
};

const renderTableIn = (language: 'en' | 'uk', users: UserSummary[]) =>
  render(
    <UsersTable
      users={users}
      currentUserId={1}
      onEdit={vi.fn()}
      onSetPassword={vi.fn()}
      onToggleActive={vi.fn()}
      onDelete={vi.fn()}
    />,
    { language },
  );

/** Opens the row menu: the trigger button has aria-label "Actions: <name>". */
const openMenu = async (name: string) => {
  await userEvent.click(screen.getByRole('button', { name: `Actions: ${name}` }));
};

describe('UsersTable', () => {
  it('AC-21: lists name, login, role and a disabled status', () => {
    renderTable([owner, makeUser(), makeUser({ id: 3, name: 'Олена', login: 'olena', isActive: false })]);

    expect(screen.getByText('Іван')).toBeInTheDocument();
    expect(screen.getByText('ivan')).toBeInTheDocument();
    expect(screen.getByText('owner')).toBeInTheDocument();
    expect(screen.getAllByText('Seller')).toHaveLength(2);
    expect(screen.getAllByText('Owner')).toHaveLength(1);
    expect(screen.getAllByText('Disabled')).toHaveLength(1);
    expect(screen.queryByText('Продавець')).not.toBeInTheDocument();
    expect(screen.queryByText('Вимкнений')).not.toBeInTheDocument();
  });

  it('has the columns Name, Login, Role', () => {
    renderTable([owner, makeUser()]);

    for (const label of ['Name', 'Login', 'Role']) {
      expect(screen.getByRole('columnheader', { name: label })).toBeInTheDocument();
    }
  });

  it('shows a hint when there are no users', () => {
    renderTable([]);

    expect(screen.getByText('No users')).toBeInTheDocument();
    expect(screen.queryByText('Користувачів немає')).not.toBeInTheDocument();
  });

  it('AC-24a: Edit calls onEdit with the user', async () => {
    const ivan = makeUser();
    const handlers = renderTable([owner, ivan]);

    await openMenu('Іван');
    await userEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));

    expect(handlers.onEdit).toHaveBeenCalledWith(ivan);
  });

  it('AC-26: New password calls onSetPassword with the user', async () => {
    const ivan = makeUser();
    const handlers = renderTable([owner, ivan]);

    await openMenu('Іван');
    await userEvent.click(screen.getByRole('menuitem', { name: 'New password' }));

    expect(handlers.onSetPassword).toHaveBeenCalledWith(ivan);
  });

  it('AC-25: an active user can be disabled, a disabled one enabled', async () => {
    const ivan = makeUser();
    const olena = makeUser({ id: 3, name: 'Олена', login: 'olena', isActive: false });
    const handlers = renderTable([owner, ivan, olena]);

    await openMenu('Іван');
    await userEvent.click(screen.getByRole('menuitem', { name: 'Disable' }));
    expect(handlers.onToggleActive).toHaveBeenCalledWith(ivan);
  });

  it('AC-25: a disabled user shows Enable in the menu', async () => {
    const olena = makeUser({ id: 3, name: 'Олена', login: 'olena', isActive: false });
    const handlers = renderTable([owner, olena]);

    await openMenu('Олена');
    expect(screen.queryByRole('menuitem', { name: 'Disable' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('menuitem', { name: 'Enable' }));

    expect(handlers.onToggleActive).toHaveBeenCalledWith(olena);
  });

  it('AC-27: Delete calls onDelete with the user', async () => {
    const ivan = makeUser();
    const handlers = renderTable([owner, ivan]);

    await openMenu('Іван');
    await userEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));

    expect(handlers.onDelete).toHaveBeenCalledWith(ivan);
  });

  it('AC-28: on your own row Disable, Delete and New password are disabled, Edit is not', async () => {
    const handlers = renderTable([owner, makeUser()], 1);

    await openMenu('Власник');

    expect(screen.getByRole('menuitem', { name: 'Edit' })).toBeEnabled();
    expect(screen.getByRole('menuitem', { name: 'Disable' })).toBeDisabled();
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toBeDisabled();
    expect(screen.getByRole('menuitem', { name: 'New password' })).toBeDisabled();

    await userEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    expect(handlers.onDelete).not.toHaveBeenCalled();
  });

  it('AC-28: other rows keep all actions enabled', async () => {
    renderTable([owner, makeUser()], 1);

    await openMenu('Іван');
    const menu = screen.getByRole('menu');

    for (const name of ['Edit', 'New password', 'Disable', 'Delete']) {
      expect(within(menu).getByRole('menuitem', { name })).toBeEnabled();
    }
  });

  it('renders in Ukrainian', async () => {
    const olena = makeUser({ id: 3, name: 'Олена', login: 'olena', isActive: false });
    renderTableIn('uk', [owner, makeUser(), olena]);

    for (const label of ["Ім'я", 'Логін', 'Роль']) {
      expect(screen.getByRole('columnheader', { name: label })).toBeInTheDocument();
    }
    expect(screen.getAllByText('Продавець')).toHaveLength(2);
    expect(screen.getAllByText('Власник').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Вимкнений')).toHaveLength(1);

    await userEvent.click(screen.getByRole('button', { name: 'Дії: Іван' }));
    const menu = screen.getByRole('menu');
    for (const name of ['Редагувати', 'Новий пароль', 'Вимкнути', 'Видалити']) {
      expect(within(menu).getByRole('menuitem', { name })).toBeInTheDocument();
    }
  });

  it('shows Enable in Ukrainian for a disabled user', async () => {
    renderTableIn('uk', [owner, makeUser({ id: 3, name: 'Олена', login: 'olena', isActive: false })]);

    await userEvent.click(screen.getByRole('button', { name: 'Дії: Олена' }));

    expect(screen.getByRole('menuitem', { name: 'Увімкнути' })).toBeInTheDocument();
  });

  it('says there are no users in Ukrainian', () => {
    renderTableIn('uk', []);

    expect(screen.getByText('Користувачів немає')).toBeInTheDocument();
  });

  it('follows a language switch', async () => {
    renderTable([owner, makeUser()]);
    expect(screen.getAllByText('Seller')).toHaveLength(1);

    await act(() => i18n.changeLanguage('uk'));

    expect(screen.getAllByText('Продавець')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Дії: Іван' })).toBeInTheDocument();
  });

  it('shows names as stored', () => {
    renderTable([owner, makeUser({ name: '{{x}} $t(common.cancel)' })]);

    expect(screen.getByText('{{x}} $t(common.cancel)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Actions: {{x}} $t(common.cancel)' })).toBeInTheDocument();
  });
});
