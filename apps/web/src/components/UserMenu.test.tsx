import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { UserMenu } from './UserMenu';

describe('UserMenu', () => {
  it('AC-5: shows the user name as a single button and keeps the items hidden until it is clicked', () => {
    render(<UserMenu name="Олена Власниця" onChangePassword={vi.fn()} onLogout={vi.fn()} />);

    expect(screen.getByRole('button', { name: /Олена Власниця/ })).toBeInTheDocument();
    expect(screen.getAllByText('Олена Власниця')).toHaveLength(1);
    expect(screen.queryByText('Вийти')).not.toBeInTheDocument();
  });

  it('AC-5: lists «Змінити пароль» and «Вийти» after a click on the name', async () => {
    render(<UserMenu name="Олена Власниця" onChangePassword={vi.fn()} onLogout={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: /Олена Власниця/ }));

    expect(await screen.findByRole('menuitem', { name: /Змінити пароль/ })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Вийти/ })).toBeInTheDocument();
  });

  it('AC-5: «Вийти» calls onLogout only', async () => {
    const onChangePassword = vi.fn();
    const onLogout = vi.fn();
    render(<UserMenu name="Олена" onChangePassword={onChangePassword} onLogout={onLogout} />);

    await userEvent.click(screen.getByRole('button', { name: /Олена/ }));
    await userEvent.click(await screen.findByRole('menuitem', { name: /Вийти/ }));

    expect(onLogout).toHaveBeenCalledTimes(1);
    expect(onChangePassword).not.toHaveBeenCalled();
  });

  it('AC-29: «Змінити пароль» calls onChangePassword only', async () => {
    const onChangePassword = vi.fn();
    const onLogout = vi.fn();
    render(<UserMenu name="Олена" onChangePassword={onChangePassword} onLogout={onLogout} />);

    await userEvent.click(screen.getByRole('button', { name: /Олена/ }));
    await userEvent.click(await screen.findByRole('menuitem', { name: /Змінити пароль/ }));

    expect(onChangePassword).toHaveBeenCalledTimes(1);
    expect(onLogout).not.toHaveBeenCalled();
  });
});
