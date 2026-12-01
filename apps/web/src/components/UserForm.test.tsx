import type { UserSummary } from '@crm/shared';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { userToFormValues } from '../utils/userForm';
import { UserForm } from './UserForm';

const ivan: UserSummary = {
  id: 2,
  name: 'Іван',
  login: 'ivan',
  role: 'SELLER',
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
};

describe('UserForm', () => {
  it('AC-22: creates a seller by default with name, login and password', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<UserForm mode="create" onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText(/Ім'я/), 'Іван');
    await userEvent.type(screen.getByLabelText(/Логін/), 'IVAN');
    await userEvent.type(screen.getByLabelText(/Пароль/), 'sklad2026');
    await userEvent.click(screen.getByRole('button', { name: 'Додати' }));

    expect(onSubmit).toHaveBeenCalledWith({ name: 'Іван', login: 'ivan', password: 'sklad2026', role: 'SELLER' });
  });

  it('AC-22: can create an owner', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<UserForm mode="create" onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText(/Ім'я/), 'Марія');
    await userEvent.type(screen.getByLabelText(/Логін/), 'maria');
    await userEvent.type(screen.getByLabelText(/Пароль/), 'sklad2026');
    await userEvent.click(screen.getByText('Власник'));
    await userEvent.click(screen.getByRole('button', { name: 'Додати' }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ role: 'OWNER' }));
  });

  it('AC-24: shows the server field rules instead of submitting', async () => {
    const onSubmit = vi.fn();
    render(<UserForm mode="create" onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText(/Логін/), 'ab');
    await userEvent.type(screen.getByLabelText(/Пароль/), 'kasa123');
    await userEvent.click(screen.getByRole('button', { name: 'Додати' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText("Вкажіть ім'я")).toBeInTheDocument();
    expect(screen.getByText('Логін: 3–32 символи, латиниця, цифри, . _ -')).toBeInTheDocument();
    expect(screen.getByText('Пароль має бути щонайменше 8 символів')).toBeInTheDocument();
  });

  it('AC-24a: edit mode has no login or password field and submits only name and role', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<UserForm mode="edit" initialValues={userToFormValues(ivan)} onSubmit={onSubmit} />);

    expect(screen.queryByLabelText(/Логін/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Пароль/)).not.toBeInTheDocument();

    const name = screen.getByLabelText(/Ім'я/);
    await userEvent.clear(name);
    await userEvent.type(name, 'Іван К.');
    await userEvent.click(screen.getByText('Власник'));
    await userEvent.click(screen.getByRole('button', { name: 'Зберегти' }));

    expect(onSubmit).toHaveBeenCalledWith({ name: 'Іван К.', role: 'OWNER' });
  });

  it('AC-28: the role control is disabled when editing yourself', () => {
    render(
      <UserForm
        mode="edit"
        isSelf
        initialValues={{ ...userToFormValues(ivan), role: 'OWNER' }}
        onSubmit={vi.fn()}
      />,
    );

    expect(screen.getByRole('radio', { name: 'Власник' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'Продавець' })).toBeDisabled();
  });

  it('AC-24: edit mode still rejects an empty name', async () => {
    const onSubmit = vi.fn();
    render(<UserForm mode="edit" initialValues={userToFormValues(ivan)} onSubmit={onSubmit} />);

    await userEvent.clear(screen.getByLabelText(/Ім'я/));
    await userEvent.click(screen.getByRole('button', { name: 'Зберегти' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText("Вкажіть ім'я")).toBeInTheDocument();
  });
});
