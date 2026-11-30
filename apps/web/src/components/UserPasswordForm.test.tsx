import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { UserPasswordForm } from './UserPasswordForm';

describe('UserPasswordForm', () => {
  it('AC-26: submits the new password as a string', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<UserPasswordForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText(/Новий пароль/), 'nova2026!');
    await userEvent.click(screen.getByRole('button', { name: 'Зберегти' }));

    expect(onSubmit).toHaveBeenCalledWith('nova2026!');
  });

  it('AC-24: refuses a password shorter than 8 characters', async () => {
    const onSubmit = vi.fn();
    render(<UserPasswordForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText(/Новий пароль/), 'kasa123');
    await userEvent.click(screen.getByRole('button', { name: 'Зберегти' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Пароль має бути щонайменше 8 символів')).toBeInTheDocument();
  });
});
