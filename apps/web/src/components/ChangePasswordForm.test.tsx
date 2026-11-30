import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { ChangePasswordForm } from './ChangePasswordForm';

const fill = async (current: string, next: string, repeat: string) => {
  await userEvent.type(screen.getByLabelText('Поточний пароль'), current);
  await userEvent.type(screen.getByLabelText('Новий пароль'), next);
  await userEvent.type(screen.getByLabelText('Повторіть новий пароль'), repeat);
};

describe('ChangePasswordForm', () => {
  it('AC-29: shows three password fields and the 8-character hint', () => {
    render(<ChangePasswordForm onSubmit={vi.fn().mockResolvedValue(true)} />);

    expect(screen.getByLabelText('Поточний пароль')).toBeInTheDocument();
    expect(screen.getByLabelText('Новий пароль')).toBeInTheDocument();
    expect(screen.getByLabelText('Повторіть новий пароль')).toBeInTheDocument();
    expect(screen.getByText('щонайменше 8 символів')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Зберегти' })).toBeInTheDocument();
  });

  it('AC-29: submits the current and the new password', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<ChangePasswordForm onSubmit={onSubmit} />);

    await fill('old-pass-1', 'new-pass-123', 'new-pass-123');
    await userEvent.click(screen.getByRole('button', { name: 'Зберегти' }));

    expect(onSubmit).toHaveBeenCalledWith({ currentPassword: 'old-pass-1', newPassword: 'new-pass-123' });
  });

  it('AC-29: does not submit and shows «Паролі не збігаються» when the repeat differs', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<ChangePasswordForm onSubmit={onSubmit} />);

    await fill('old-pass-1', 'new-pass-123', 'new-pass-124');
    await userEvent.click(screen.getByRole('button', { name: 'Зберегти' }));

    expect(await screen.findByText('Паролі не збігаються')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('AC-29: does not submit a new password shorter than 8 characters', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<ChangePasswordForm onSubmit={onSubmit} />);

    await fill('old-pass-1', 'short7!', 'short7!');
    await userEvent.click(screen.getByRole('button', { name: 'Зберегти' }));

    expect(screen.getByLabelText('Новий пароль')).toBeInvalid();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('AC-29: accepts a new password of exactly 8 characters', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<ChangePasswordForm onSubmit={onSubmit} />);

    await fill('old-pass-1', '12345678', '12345678');
    await userEvent.click(screen.getByRole('button', { name: 'Зберегти' }));

    expect(onSubmit).toHaveBeenCalledWith({ currentPassword: 'old-pass-1', newPassword: '12345678' });
  });

  it('shows the button as loading and ignores a second click while the submit is pending', async () => {
    let finish: (ok: boolean) => void = () => {};
    const onSubmit = vi.fn().mockReturnValue(new Promise<boolean>((resolve) => (finish = resolve)));
    render(<ChangePasswordForm onSubmit={onSubmit} />);

    await fill('old-pass-1', 'new-pass-123', 'new-pass-123');
    await userEvent.click(screen.getByRole('button', { name: 'Зберегти' }));

    const button = screen.getByRole('button', { name: /Зберегти/ });
    expect(button).toHaveAttribute('data-loading', 'true');
    await userEvent.click(button);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    finish(true);
  });
});
