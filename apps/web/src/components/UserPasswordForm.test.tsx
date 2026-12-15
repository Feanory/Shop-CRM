import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { i18n } from '../i18n';
import { render } from '../test/render';
import { UserPasswordForm } from './UserPasswordForm';

describe('UserPasswordForm', () => {
  it('AC-26: submits the new password as a string', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<UserPasswordForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText(/New password/), 'nova2026!');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).toHaveBeenCalledWith('nova2026!');
  });

  it('AC-24: refuses a password shorter than 8 characters', async () => {
    const onSubmit = vi.fn();
    render(<UserPasswordForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText(/New password/), 'kasa123');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument();
  });

  it('renders in Ukrainian with the Ukrainian error', async () => {
    const onSubmit = vi.fn();
    render(<UserPasswordForm onSubmit={onSubmit} />, { language: 'uk' });

    await userEvent.type(screen.getByLabelText(/Новий пароль/), 'kasa123');
    await userEvent.click(screen.getByRole('button', { name: 'Зберегти' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Пароль має бути щонайменше 8 символів')).toBeInTheDocument();
  });

  it('keeps the typed password when the language is switched', async () => {
    render(<UserPasswordForm onSubmit={vi.fn()} />);
    await userEvent.type(screen.getByLabelText(/New password/), 'nova2026!');

    await act(() => i18n.changeLanguage('uk'));

    expect(screen.getByLabelText(/Новий пароль/)).toHaveValue('nova2026!');
    expect(screen.getByRole('button', { name: 'Зберегти' })).toBeInTheDocument();
  });
});
