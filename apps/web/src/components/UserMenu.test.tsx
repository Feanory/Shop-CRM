import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { UserMenu } from './UserMenu';

describe('UserMenu', () => {
  it('shows the user name as a single button and keeps the items hidden until it is clicked', () => {
    render(<UserMenu name="Олена Власниця" onChangePassword={vi.fn()} onLogout={vi.fn()} />);

    expect(screen.getByRole('button', { name: /Олена Власниця/ })).toBeInTheDocument();
    expect(screen.getAllByText('Олена Власниця')).toHaveLength(1);
    expect(screen.queryByText('Log out')).not.toBeInTheDocument();
  });

  it('lists «Change password» and «Log out» after a click on the name', async () => {
    render(<UserMenu name="Олена Власниця" onChangePassword={vi.fn()} onLogout={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: /Олена Власниця/ }));

    expect(await screen.findByRole('menuitem', { name: /Change password/ })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Log out/ })).toBeInTheDocument();
  });

  it('«Log out» calls onLogout only', async () => {
    const onChangePassword = vi.fn();
    const onLogout = vi.fn();
    render(<UserMenu name="Олена" onChangePassword={onChangePassword} onLogout={onLogout} />);

    await userEvent.click(screen.getByRole('button', { name: /Олена/ }));
    await userEvent.click(await screen.findByRole('menuitem', { name: /Log out/ }));

    expect(onLogout).toHaveBeenCalledTimes(1);
    expect(onChangePassword).not.toHaveBeenCalled();
  });

  it('«Change password» calls onChangePassword only', async () => {
    const onChangePassword = vi.fn();
    const onLogout = vi.fn();
    render(<UserMenu name="Олена" onChangePassword={onChangePassword} onLogout={onLogout} />);

    await userEvent.click(screen.getByRole('button', { name: /Олена/ }));
    await userEvent.click(await screen.findByRole('menuitem', { name: /Change password/ }));

    expect(onChangePassword).toHaveBeenCalledTimes(1);
    expect(onLogout).not.toHaveBeenCalled();
  });

  it('AC-2: shows the Ukrainian items when the language is Ukrainian', async () => {
    render(<UserMenu name="Олена" onChangePassword={vi.fn()} onLogout={vi.fn()} />, { language: 'uk' });

    await userEvent.click(screen.getByRole('button', { name: /Олена/ }));

    expect(await screen.findByRole('menuitem', { name: /Змінити пароль/ })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Вийти/ })).toBeInTheDocument();
  });

  it('truncates a long name with an ellipsis, keeps the full name accessible and the menu working', async () => {
    const longName = 'Олена-Марія Власниця-Ковальчук Другоїпрізвище Тест';
    expect(longName).toHaveLength(50);
    render(<UserMenu name={longName} onChangePassword={vi.fn()} onLogout={vi.fn()} />);

    const button = screen.getByRole('button', { name: longName });
    const nameElement = screen.getByText(longName);
    expect(nameElement).toHaveAttribute('data-truncate', 'end');
    expect(button).toContainElement(nameElement);

    await userEvent.click(button);
    expect(await screen.findByRole('menuitem', { name: /Log out/ })).toBeInTheDocument();
  });
});
