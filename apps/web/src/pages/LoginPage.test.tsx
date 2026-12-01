import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CurrentUser } from '@crm/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { login } from '../api/auth';
import { render } from '../test/render';
import { notifyError } from '../utils/notify';
import { LoginPage } from './LoginPage';

vi.mock('../api/auth', () => ({ login: vi.fn() }));
vi.mock('../utils/notify', () => ({ notifyError: vi.fn(), notifySuccess: vi.fn() }));

const olena: CurrentUser = { id: 1, name: 'Олена', login: 'olena', role: 'SELLER' };

const fillAndSubmit = async (password = 'secret-123') => {
  await userEvent.type(screen.getByLabelText('Логін'), 'olena');
  await userEvent.type(screen.getByLabelText('Пароль'), password);
  await userEvent.click(screen.getByRole('button', { name: 'Увійти' }));
};

beforeEach(() => {
  vi.mocked(login).mockReset().mockResolvedValue(olena);
  vi.mocked(notifyError).mockReset();
});

describe('LoginPage', () => {
  it('shows the store title and the form', () => {
    render(<LoginPage onLoggedIn={vi.fn()} />);

    expect(screen.getByText('Магазин косметики')).toBeInTheDocument();
    expect(screen.getByLabelText('Логін')).toBeInTheDocument();
  });

  it('AC-1: logs in and passes the user to onLoggedIn', async () => {
    const onLoggedIn = vi.fn();
    render(<LoginPage onLoggedIn={onLoggedIn} />);

    await fillAndSubmit();

    await vi.waitFor(() => expect(onLoggedIn).toHaveBeenCalledWith(olena));
    expect(login).toHaveBeenCalledWith({ login: 'olena', password: 'secret-123' });
    expect(notifyError).not.toHaveBeenCalled();
  });

  it('AC-2: shows the server message and clears the password when login fails', async () => {
    vi.mocked(login).mockRejectedValue(new Error('Невірний логін або пароль'));
    const onLoggedIn = vi.fn();
    render(<LoginPage onLoggedIn={onLoggedIn} />);

    await fillAndSubmit('wrong-pass');

    await vi.waitFor(() => expect(notifyError).toHaveBeenCalledTimes(1));
    expect(vi.mocked(notifyError).mock.calls[0][0]).toEqual(new Error('Невірний логін або пароль'));
    expect(onLoggedIn).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(screen.getByLabelText('Пароль')).toHaveValue(''));
  });

  it('AC-6: shows the expired-session alert when expired is true', () => {
    render(<LoginPage onLoggedIn={vi.fn()} expired />);

    expect(screen.getByText('Сесія закінчилась, увійдіть знову')).toBeInTheDocument();
  });

  it('shows no alert by default', () => {
    render(<LoginPage onLoggedIn={vi.fn()} />);

    expect(screen.queryByText('Сесія закінчилась, увійдіть знову')).not.toBeInTheDocument();
  });
});
