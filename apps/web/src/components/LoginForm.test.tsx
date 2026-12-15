import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { LoginForm } from './LoginForm';

describe('LoginForm', () => {
  it('submits the login and password', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<LoginForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('Login'), 'olena');
    await userEvent.type(screen.getByLabelText('Password'), 'secret-123');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(onSubmit).toHaveBeenCalledWith({ login: 'olena', password: 'secret-123' });
  });

  it('submits with Enter in the password field', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<LoginForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('Login'), 'olena');
    await userEvent.type(screen.getByLabelText('Password'), 'secret-123{Enter}');

    expect(onSubmit).toHaveBeenCalledWith({ login: 'olena', password: 'secret-123' });
  });

  it('sets autocomplete hints for password managers', () => {
    render(<LoginForm onSubmit={vi.fn().mockResolvedValue(true)} />);

    expect(screen.getByLabelText('Login')).toHaveAttribute('autocomplete', 'username');
    expect(screen.getByLabelText('Password')).toHaveAttribute('autocomplete', 'current-password');
  });

  it('clears the password but keeps the login after a failed submit', async () => {
    const onSubmit = vi.fn().mockResolvedValue(false);
    render(<LoginForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('Login'), 'olena');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong-pass');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await vi.waitFor(() => expect(screen.getByLabelText('Password')).toHaveValue(''));
    expect(screen.getByLabelText('Login')).toHaveValue('olena');
  });

  it('keeps the password when the submit succeeded', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<LoginForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('Login'), 'olena');
    await userEvent.type(screen.getByLabelText('Password'), 'secret-123');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(screen.getByLabelText('Password')).toHaveValue('secret-123');
  });

  it('shows the button as loading and ignores a second click while the submit is pending', async () => {
    let finish: (ok: boolean) => void = () => {};
    const onSubmit = vi.fn().mockReturnValue(new Promise<boolean>((resolve) => (finish = resolve)));
    render(<LoginForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('Login'), 'olena');
    await userEvent.type(screen.getByLabelText('Password'), 'secret-123');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    const button = screen.getByRole('button', { name: /Sign in/ });
    expect(button).toHaveAttribute('data-loading', 'true');
    await userEvent.click(button);
    expect(onSubmit).toHaveBeenCalledTimes(1);

    finish(false);
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Sign in' })).not.toHaveAttribute('data-loading'));
  });

  it('AC-2: shows the Ukrainian labels when the language is Ukrainian', () => {
    render(<LoginForm onSubmit={vi.fn().mockResolvedValue(true)} />, { language: 'uk' });

    expect(screen.getByLabelText('Логін')).toBeInTheDocument();
    expect(screen.getByLabelText('Пароль')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Увійти' })).toBeInTheDocument();
  });
});
