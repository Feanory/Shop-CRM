import type { UserSummary } from '@crm/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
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

/** Opens the row menu: the trigger button has aria-label "Дії: <name>". */
const openMenu = async (name: string) => {
  await userEvent.click(screen.getByRole('button', { name: `Дії: ${name}` }));
};

describe('UsersTable', () => {
  it('AC-21: lists name, login, role and a disabled status', () => {
    renderTable([owner, makeUser(), makeUser({ id: 3, name: 'Олена', login: 'olena', isActive: false })]);

    expect(screen.getByText('Іван')).toBeInTheDocument();
    expect(screen.getByText('ivan')).toBeInTheDocument();
    expect(screen.getByText('owner')).toBeInTheDocument();
    expect(screen.getAllByText('Продавець')).toHaveLength(2);
    expect(screen.getAllByText('Власник').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Вимкнений')).toHaveLength(1);
  });

  it('AC-24a: Edit calls onEdit with the user', async () => {
    const ivan = makeUser();
    const handlers = renderTable([owner, ivan]);

    await openMenu('Іван');
    await userEvent.click(screen.getByRole('menuitem', { name: 'Редагувати' }));

    expect(handlers.onEdit).toHaveBeenCalledWith(ivan);
  });

  it('AC-26: New password calls onSetPassword with the user', async () => {
    const ivan = makeUser();
    const handlers = renderTable([owner, ivan]);

    await openMenu('Іван');
    await userEvent.click(screen.getByRole('menuitem', { name: 'Новий пароль' }));

    expect(handlers.onSetPassword).toHaveBeenCalledWith(ivan);
  });

  it('AC-25: an active user can be disabled, a disabled one enabled', async () => {
    const ivan = makeUser();
    const olena = makeUser({ id: 3, name: 'Олена', login: 'olena', isActive: false });
    const handlers = renderTable([owner, ivan, olena]);

    await openMenu('Іван');
    await userEvent.click(screen.getByRole('menuitem', { name: 'Вимкнути' }));
    expect(handlers.onToggleActive).toHaveBeenCalledWith(ivan);
  });

  it('AC-25: a disabled user shows Enable in the menu', async () => {
    const olena = makeUser({ id: 3, name: 'Олена', login: 'olena', isActive: false });
    const handlers = renderTable([owner, olena]);

    await openMenu('Олена');
    expect(screen.queryByRole('menuitem', { name: 'Вимкнути' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('menuitem', { name: 'Увімкнути' }));

    expect(handlers.onToggleActive).toHaveBeenCalledWith(olena);
  });

  it('AC-27: Delete calls onDelete with the user', async () => {
    const ivan = makeUser();
    const handlers = renderTable([owner, ivan]);

    await openMenu('Іван');
    await userEvent.click(screen.getByRole('menuitem', { name: 'Видалити' }));

    expect(handlers.onDelete).toHaveBeenCalledWith(ivan);
  });

  it('AC-28: on your own row Disable, Delete and New password are disabled, Edit is not', async () => {
    const handlers = renderTable([owner, makeUser()], 1);

    await openMenu('Власник');

    expect(screen.getByRole('menuitem', { name: 'Редагувати' })).toBeEnabled();
    expect(screen.getByRole('menuitem', { name: 'Вимкнути' })).toBeDisabled();
    expect(screen.getByRole('menuitem', { name: 'Видалити' })).toBeDisabled();
    expect(screen.getByRole('menuitem', { name: 'Новий пароль' })).toBeDisabled();

    await userEvent.click(screen.getByRole('menuitem', { name: 'Видалити' }));
    expect(handlers.onDelete).not.toHaveBeenCalled();
  });

  it('AC-28: other rows keep all actions enabled', async () => {
    renderTable([owner, makeUser()], 1);

    await openMenu('Іван');
    const menu = screen.getByRole('menu');

    for (const name of ['Редагувати', 'Новий пароль', 'Вимкнути', 'Видалити']) {
      expect(within(menu).getByRole('menuitem', { name })).toBeEnabled();
    }
  });
});
