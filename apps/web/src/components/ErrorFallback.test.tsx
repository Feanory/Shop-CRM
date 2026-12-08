import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { ErrorFallback } from './ErrorFallback';

describe('ErrorFallback', () => {
  it('AC-8: shows the title and the reassuring text', () => {
    render(<ErrorFallback actionLabel="Відкрити знову" onAction={vi.fn()} />);

    expect(screen.getByText('Щось пішло не так')).toBeInTheDocument();
    expect(screen.getByText('Ми вже знаємо про це.')).toBeInTheDocument();
  });

  it('AC-8: the button shows the label from props and calls onAction on click', async () => {
    const onAction = vi.fn();
    render(<ErrorFallback actionLabel="Оновити сторінку" onAction={onAction} />);

    await userEvent.click(screen.getByRole('button', { name: 'Оновити сторінку' }));

    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
