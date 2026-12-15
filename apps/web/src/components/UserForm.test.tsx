import type { UserSummary } from '@crm/shared';
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { i18n } from '../i18n';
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

    await userEvent.type(screen.getByLabelText(/Name/), 'Іван');
    await userEvent.type(screen.getByLabelText(/Login/), 'IVAN');
    await userEvent.type(screen.getByLabelText(/Password/), 'sklad2026');
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));

    expect(onSubmit).toHaveBeenCalledWith({ name: 'Іван', login: 'ivan', password: 'sklad2026', role: 'SELLER' });
  });

  it('AC-22: can create an owner', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<UserForm mode="create" onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText(/Name/), 'Марія');
    await userEvent.type(screen.getByLabelText(/Login/), 'maria');
    await userEvent.type(screen.getByLabelText(/Password/), 'sklad2026');
    await userEvent.click(screen.getByText('Owner'));
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ role: 'OWNER' }));
  });

  it('AC-24: shows the server field rules instead of submitting', async () => {
    const onSubmit = vi.fn();
    render(<UserForm mode="create" onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText(/Login/), 'ab');
    await userEvent.type(screen.getByLabelText(/Password/), 'kasa123');
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Enter a name')).toBeInTheDocument();
    expect(screen.getByText('Login: 3–32 characters, Latin letters, digits, . _ -')).toBeInTheDocument();
    expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument();
  });

  it('AC-24a: edit mode has no login or password field and submits only name and role', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<UserForm mode="edit" initialValues={userToFormValues(ivan)} onSubmit={onSubmit} />);

    expect(screen.queryByLabelText(/Login/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Password/)).not.toBeInTheDocument();

    const name = screen.getByLabelText(/Name/);
    await userEvent.clear(name);
    await userEvent.type(name, 'Іван К.');
    await userEvent.click(screen.getByText('Owner'));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).toHaveBeenCalledWith({ name: 'Іван К.', role: 'OWNER' });
  });

  it('AC-28: the role control is disabled when editing yourself', () => {
    render(
      <UserForm mode="edit" isSelf initialValues={{ ...userToFormValues(ivan), role: 'OWNER' }} onSubmit={vi.fn()} />,
    );

    expect(screen.getByRole('radio', { name: 'Owner' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'Seller' })).toBeDisabled();
  });

  it('AC-24: edit mode still rejects an empty name', async () => {
    const onSubmit = vi.fn();
    render(<UserForm mode="edit" initialValues={userToFormValues(ivan)} onSubmit={onSubmit} />);

    await userEvent.clear(screen.getByLabelText(/Name/));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Enter a name')).toBeInTheDocument();
  });

  it('shows the field labels, role names and the Role caption in English', () => {
    render(<UserForm mode="create" onSubmit={vi.fn()} />);

    expect(screen.getByLabelText(/Name/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Login/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Password/)).toBeInTheDocument();
    expect(screen.getByText('Role')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Seller' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Owner' })).toBeInTheDocument();
    expect(screen.queryByText('Роль')).not.toBeInTheDocument();
  });

  it('renders in Ukrainian', () => {
    render(<UserForm mode="create" onSubmit={vi.fn()} />, { language: 'uk' });

    expect(screen.getByLabelText(/Ім'я/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Логін/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Пароль/)).toBeInTheDocument();
    expect(screen.getByText('Роль')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Продавець' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Власник' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Додати' })).toBeInTheDocument();
  });

  it('renders the edit button in Ukrainian', () => {
    render(<UserForm mode="edit" initialValues={userToFormValues(ivan)} onSubmit={vi.fn()} />, { language: 'uk' });

    expect(screen.getByRole('button', { name: 'Зберегти' })).toBeInTheDocument();
  });

  it('AC-15: shows the validation errors in Ukrainian', async () => {
    const onSubmit = vi.fn();
    render(<UserForm mode="create" onSubmit={onSubmit} />, { language: 'uk' });

    await userEvent.type(screen.getByLabelText(/Логін/), 'a');
    await userEvent.type(screen.getByLabelText(/Пароль/), 'kasa123');
    await userEvent.click(screen.getByRole('button', { name: 'Додати' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText("Вкажіть ім'я")).toBeInTheDocument();
    expect(screen.getByText('Логін: 3–32 символи, латиниця, цифри, . _ -')).toBeInTheDocument();
    expect(screen.getByText('Пароль має бути щонайменше 8 символів')).toBeInTheDocument();
  });

  it('keeps typed values and the chosen role when the language is switched', async () => {
    render(<UserForm mode="create" onSubmit={vi.fn()} />);
    await userEvent.type(screen.getByLabelText(/Name/), 'Марія');
    await userEvent.type(screen.getByLabelText(/Login/), 'maria');
    await userEvent.type(screen.getByLabelText(/Password/), 'sklad2026');
    await userEvent.click(screen.getByText('Owner'));

    await act(() => i18n.changeLanguage('uk'));

    expect(screen.getByLabelText(/Ім'я/)).toHaveValue('Марія');
    expect(screen.getByLabelText(/Логін/)).toHaveValue('maria');
    expect(screen.getByLabelText(/Пароль/)).toHaveValue('sklad2026');
    expect(screen.getByRole('radio', { name: 'Власник' })).toBeChecked();
  });
});
