import { beforeEach, describe, expect, it, vi } from 'vitest';
import { request } from './request';
import { createUser, deleteUser, getUsers, setUserPassword, updateUser } from './users';

vi.mock('./request', () => ({ request: vi.fn() }));

beforeEach(() => {
  vi.mocked(request).mockReset();
});

describe('users api', () => {
  it('getUsers gets /users', () => {
    getUsers();

    expect(request).toHaveBeenCalledWith('/users');
  });

  it('createUser posts JSON to /users', () => {
    const user = { name: 'Іван', login: 'ivan', password: 'sklad2026', role: 'SELLER' as const };

    createUser(user);

    expect(request).toHaveBeenCalledWith('/users', { method: 'POST', body: JSON.stringify(user) });
  });

  it('updateUser patches /users/:id', () => {
    updateUser(4, { isActive: false });

    expect(request).toHaveBeenCalledWith('/users/4', { method: 'PATCH', body: '{"isActive":false}' });
  });

  it('setUserPassword puts the new password to /users/:id/password', () => {
    setUserPassword(4, { password: 'nova2026!' });

    expect(request).toHaveBeenCalledWith('/users/4/password', {
      method: 'PUT',
      body: '{"password":"nova2026!"}',
    });
  });

  it('deleteUser deletes /users/:id', () => {
    deleteUser(4);

    expect(request).toHaveBeenCalledWith('/users/4', { method: 'DELETE' });
  });
});
