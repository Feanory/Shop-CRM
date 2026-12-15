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
  await userEvent.type(screen.getByLabelText('Login'), 'olena');
  await userEvent.type(screen.getByLabelText('Password'), password);
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
};

beforeEach(() => {
  vi.mocked(login).mockReset().mockResolvedValue(olena);
  vi.mocked(notifyError).mockReset();
});

describe('LoginPage', () => {
  it('shows the store title and the form', () => {
    render(<LoginPage onLoggedIn={vi.fn()} />);

    expect(screen.getByText('Cosmetics store')).toBeInTheDocument();
    expect(screen.getByLabelText('Login')).toBeInTheDocument();
  });

  it('logs in and passes the user to onLoggedIn', async () => {
    const onLoggedIn = vi.fn();
    render(<LoginPage onLoggedIn={onLoggedIn} />);

    await fillAndSubmit();

    await vi.waitFor(() => expect(onLoggedIn).toHaveBeenCalledWith(olena));
    expect(login).toHaveBeenCalledWith({ login: 'olena', password: 'secret-123' });
    expect(notifyError).not.toHaveBeenCalled();
  });

  it('shows the server message and clears the password when login fails', async () => {
    vi.mocked(login).mockRejectedValue(new Error('Невірний логін або пароль'));
    const onLoggedIn = vi.fn();
    render(<LoginPage onLoggedIn={onLoggedIn} />);

    await fillAndSubmit('wrong-pass');

    await vi.waitFor(() => expect(notifyError).toHaveBeenCalledTimes(1));
    expect(vi.mocked(notifyError).mock.calls[0][0]).toEqual(new Error('Невірний логін або пароль'));
    expect(onLoggedIn).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(screen.getByLabelText('Password')).toHaveValue(''));
  });

  it('shows the expired-session alert when expired is true', () => {
    render(<LoginPage onLoggedIn={vi.fn()} expired />);

    expect(screen.getByText('Session expired, please sign in again')).toBeInTheDocument();
  });

  it('shows no alert by default', () => {
    render(<LoginPage onLoggedIn={vi.fn()} />);

    expect(screen.queryByText('Session expired, please sign in again')).not.toBeInTheDocument();
  });

  it('AC-1: a fresh browser sees the English page, the tab title and html lang', () => {
    render(<LoginPage onLoggedIn={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'Cosmetics store' })).toBeInTheDocument();
    expect(screen.getByLabelText('Login')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
    expect(document.title).toBe('Cosmetics store');
    expect(document.documentElement.lang).toBe('en');
  });

  it('AC-1: the switch shows EN selected and УКР', () => {
    render(<LoginPage onLoggedIn={vi.fn()} />);

    expect(screen.getByRole('radio', { name: 'EN' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'УКР' })).not.toBeChecked();
  });

  it('AC-2: clicking УКР switches the page to Ukrainian in place and stores the choice', async () => {
    render(<LoginPage onLoggedIn={vi.fn()} />);
    await userEvent.type(screen.getByLabelText('Login'), 'olena');

    await userEvent.click(screen.getByText('УКР'));

    expect(screen.getByRole('heading', { name: 'Магазин косметики' })).toBeInTheDocument();
    expect(screen.getByLabelText('Логін')).toHaveValue('olena');
    expect(screen.getByLabelText('Пароль')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Увійти' })).toBeInTheDocument();
    expect(document.title).toBe('Магазин косметики');
    expect(document.documentElement.lang).toBe('uk');
    expect(localStorage.getItem('crm.language')).toBe('uk');
    expect(screen.getByRole('radio', { name: 'УКР' })).toBeChecked();
  });

  it('AC-2: clicking EN switches back to English', async () => {
    render(<LoginPage onLoggedIn={vi.fn()} />);
    await userEvent.click(screen.getByText('УКР'));

    await userEvent.click(screen.getByText('EN'));

    expect(screen.getByRole('heading', { name: 'Cosmetics store' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
    expect(document.title).toBe('Cosmetics store');
    expect(document.documentElement.lang).toBe('en');
    expect(localStorage.getItem('crm.language')).toBe('en');
  });

  it('AC-2: a page rendered in Ukrainian (as after a reload with the stored choice) is Ukrainian', () => {
    render(<LoginPage onLoggedIn={vi.fn()} expired />, { language: 'uk' });

    expect(screen.getByRole('heading', { name: 'Магазин косметики' })).toBeInTheDocument();
    expect(screen.getByLabelText('Логін')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Увійти' })).toBeInTheDocument();
    expect(screen.getByText('Сесія закінчилась, увійдіть знову')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'УКР' })).toBeChecked();
  });
});
