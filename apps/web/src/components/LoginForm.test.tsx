import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { LoginForm } from './LoginForm';

describe('LoginForm', () => {
  it('AC-1: submits the login and password', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<LoginForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('Логін'), 'olena');
    await userEvent.type(screen.getByLabelText('Пароль'), 'secret-123');
    await userEvent.click(screen.getByRole('button', { name: 'Увійти' }));

    expect(onSubmit).toHaveBeenCalledWith({ login: 'olena', password: 'secret-123' });
  });

  it('submits with Enter in the password field', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<LoginForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('Логін'), 'olena');
    await userEvent.type(screen.getByLabelText('Пароль'), 'secret-123{Enter}');

    expect(onSubmit).toHaveBeenCalledWith({ login: 'olena', password: 'secret-123' });
  });

  it('sets autocomplete hints for password managers', () => {
    render(<LoginForm onSubmit={vi.fn().mockResolvedValue(true)} />);

    expect(screen.getByLabelText('Логін')).toHaveAttribute('autocomplete', 'username');
    expect(screen.getByLabelText('Пароль')).toHaveAttribute('autocomplete', 'current-password');
  });

  it('AC-2: clears the password but keeps the login after a failed submit', async () => {
    const onSubmit = vi.fn().mockResolvedValue(false);
    render(<LoginForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('Логін'), 'olena');
    await userEvent.type(screen.getByLabelText('Пароль'), 'wrong-pass');
    await userEvent.click(screen.getByRole('button', { name: 'Увійти' }));

    await vi.waitFor(() => expect(screen.getByLabelText('Пароль')).toHaveValue(''));
    expect(screen.getByLabelText('Логін')).toHaveValue('olena');
  });

  it('keeps the password when the submit succeeded', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<LoginForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('Логін'), 'olena');
    await userEvent.type(screen.getByLabelText('Пароль'), 'secret-123');
    await userEvent.click(screen.getByRole('button', { name: 'Увійти' }));

    expect(screen.getByLabelText('Пароль')).toHaveValue('secret-123');
  });

  it('shows the button as loading and ignores a second click while the submit is pending', async () => {
    let finish: (ok: boolean) => void = () => {};
    const onSubmit = vi.fn().mockReturnValue(new Promise<boolean>((resolve) => (finish = resolve)));
    render(<LoginForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('Логін'), 'olena');
    await userEvent.type(screen.getByLabelText('Пароль'), 'secret-123');
    await userEvent.click(screen.getByRole('button', { name: 'Увійти' }));

    const button = screen.getByRole('button', { name: /Увійти/ });
    expect(button).toHaveAttribute('data-loading', 'true');
    await userEvent.click(button);
    expect(onSubmit).toHaveBeenCalledTimes(1);

    finish(false);
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Увійти' })).not.toHaveAttribute('data-loading'));
  });
});
