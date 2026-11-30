import { beforeEach, describe, expect, it, vi } from 'vitest';
import { changeOwnPassword, getMe, login, logout } from './auth';
import { request } from './request';

vi.mock('./request', () => ({ request: vi.fn() }));

beforeEach(() => {
  vi.mocked(request).mockReset();
});

describe('auth api', () => {
  it('login posts the credentials to /auth/login', () => {
    login({ login: 'olena', password: 'kasa2026!' });

    expect(request).toHaveBeenCalledWith('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ login: 'olena', password: 'kasa2026!' }),
    });
  });

  it('logout posts to /auth/logout', () => {
    logout();

    expect(request).toHaveBeenCalledWith('/auth/logout', { method: 'POST' });
  });

  it('getMe gets /auth/me', () => {
    getMe();

    expect(request).toHaveBeenCalledWith('/auth/me');
  });

  it('changeOwnPassword posts both passwords to /auth/password', () => {
    changeOwnPassword({ currentPassword: 'kasa2026!', newPassword: 'kasa2027!' });

    expect(request).toHaveBeenCalledWith('/auth/password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword: 'kasa2026!', newPassword: 'kasa2027!' }),
    });
  });
});
