import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { StocktakePostDialog } from './StocktakePostDialog';

describe('StocktakePostDialog', () => {
  it('posts right away when everything is counted', async () => {
    const onPost = vi.fn();
    render(<StocktakePostDialog opened uncountedLines={0} onClose={vi.fn()} onPost={onPost} />);

    expect(screen.queryByText(/Не пораховано/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Провести' }));

    expect(onPost).toHaveBeenCalledWith('KEEP');
  });

  it('asks what to do with uncounted lines before posting', async () => {
    const onPost = vi.fn();
    render(<StocktakePostDialog opened uncountedLines={4} onClose={vi.fn()} onPost={onPost} />);

    expect(screen.getByText('Не пораховано товарів: 4')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Провести' })).toBeDisabled();

    await userEvent.click(screen.getByLabelText('Їх немає в магазині: поставити залишок 0'));
    await userEvent.click(screen.getByRole('button', { name: 'Провести' }));

    expect(onPost).toHaveBeenCalledWith('ZERO');
  });

  it('closes on cancel', async () => {
    const onClose = vi.fn();
    render(<StocktakePostDialog opened uncountedLines={0} onClose={onClose} onPost={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: 'Скасувати' }));

    expect(onClose).toHaveBeenCalled();
  });
});
