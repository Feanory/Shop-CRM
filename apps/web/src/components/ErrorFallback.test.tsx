import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { ErrorFallback } from './ErrorFallback';

describe('ErrorFallback', () => {
  it('shows the title and the reassuring text', () => {
    render(<ErrorFallback actionLabel="Reopen" onAction={vi.fn()} />);

    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    expect(screen.getByText('We already know about it.')).toBeInTheDocument();
  });

  it('the button shows the label from props and calls onAction on click', async () => {
    const onAction = vi.fn();
    render(<ErrorFallback actionLabel="Reload page" onAction={onAction} />);

    await userEvent.click(screen.getByRole('button', { name: 'Reload page' }));

    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('AC-2: shows the Ukrainian texts when the language is Ukrainian', () => {
    render(<ErrorFallback actionLabel="Відкрити знову" onAction={vi.fn()} />, { language: 'uk' });

    expect(screen.getByText('Щось пішло не так')).toBeInTheDocument();
    expect(screen.getByText('Ми вже знаємо про це.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Відкрити знову' })).toBeInTheDocument();
  });
});
