import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { ChangePasswordForm } from './ChangePasswordForm';

const fill = async (current: string, next: string, repeat: string) => {
  await userEvent.type(screen.getByLabelText('Current password'), current);
  await userEvent.type(screen.getByLabelText('New password'), next);
  await userEvent.type(screen.getByLabelText('Repeat new password'), repeat);
};

describe('ChangePasswordForm', () => {
  it('shows three password fields and the 8-character hint', () => {
    render(<ChangePasswordForm onSubmit={vi.fn().mockResolvedValue(true)} />);

    expect(screen.getByLabelText('Current password')).toBeInTheDocument();
    expect(screen.getByLabelText('New password')).toBeInTheDocument();
    expect(screen.getByLabelText('Repeat new password')).toBeInTheDocument();
    expect(screen.getByText('at least 8 characters')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
  });

  it('submits the current and the new password', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<ChangePasswordForm onSubmit={onSubmit} />);

    await fill('old-pass-1', 'new-pass-123', 'new-pass-123');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).toHaveBeenCalledWith({ currentPassword: 'old-pass-1', newPassword: 'new-pass-123' });
  });

  it('does not submit and shows «Passwords do not match» when the repeat differs', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<ChangePasswordForm onSubmit={onSubmit} />);

    await fill('old-pass-1', 'new-pass-123', 'new-pass-124');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Passwords do not match')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('does not submit a new password shorter than 8 characters', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<ChangePasswordForm onSubmit={onSubmit} />);

    await fill('old-pass-1', 'short7!', 'short7!');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(screen.getByLabelText('New password')).toBeInvalid();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('accepts a new password of exactly 8 characters', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<ChangePasswordForm onSubmit={onSubmit} />);

    await fill('old-pass-1', '12345678', '12345678');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).toHaveBeenCalledWith({ currentPassword: 'old-pass-1', newPassword: '12345678' });
  });

  it('shows the button as loading and ignores a second click while the submit is pending', async () => {
    let finish: (ok: boolean) => void = () => {};
    const onSubmit = vi.fn().mockReturnValue(new Promise<boolean>((resolve) => (finish = resolve)));
    render(<ChangePasswordForm onSubmit={onSubmit} />);

    await fill('old-pass-1', 'new-pass-123', 'new-pass-123');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    const button = screen.getByRole('button', { name: /Save/ });
    expect(button).toHaveAttribute('data-loading', 'true');
    await userEvent.click(button);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    finish(true);
  });

  it('AC-2: shows the Ukrainian labels, hint and mismatch error when the language is Ukrainian', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<ChangePasswordForm onSubmit={onSubmit} />, { language: 'uk' });

    expect(screen.getByLabelText('Поточний пароль')).toBeInTheDocument();
    expect(screen.getByLabelText('Новий пароль')).toBeInTheDocument();
    expect(screen.getByLabelText('Повторіть новий пароль')).toBeInTheDocument();
    expect(screen.getByText('щонайменше 8 символів')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Поточний пароль'), 'old-pass-1');
    await userEvent.type(screen.getByLabelText('Новий пароль'), 'new-pass-123');
    await userEvent.type(screen.getByLabelText('Повторіть новий пароль'), 'new-pass-124');
    await userEvent.click(screen.getByRole('button', { name: 'Зберегти' }));

    expect(await screen.findByText('Паролі не збігаються')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
