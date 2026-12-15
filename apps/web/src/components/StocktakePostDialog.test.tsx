import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { StocktakePostDialog } from './StocktakePostDialog';

describe('StocktakePostDialog', () => {
  it('posts right away when everything is counted', async () => {
    const onPost = vi.fn();
    render(<StocktakePostDialog opened uncountedLines={0} onClose={vi.fn()} onPost={onPost} />);

    expect(screen.queryByText(/Products not counted/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Post' }));

    expect(onPost).toHaveBeenCalledWith('KEEP');
  });

  it('asks what to do with uncounted lines before posting', async () => {
    const onPost = vi.fn();
    render(<StocktakePostDialog opened uncountedLines={4} onClose={vi.fn()} onPost={onPost} />);

    expect(screen.getByText('Products not counted: 4')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Post' })).toBeDisabled();

    await userEvent.click(screen.getByLabelText('They are not in the store: set stock to 0'));
    await userEvent.click(screen.getByRole('button', { name: 'Post' }));

    expect(onPost).toHaveBeenCalledWith('ZERO');
  });

  it('closes on cancel', async () => {
    const onClose = vi.fn();
    render(<StocktakePostDialog opened uncountedLines={0} onClose={onClose} onPost={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalled();
  });

  it('explains the posting', () => {
    render(<StocktakePostDialog opened uncountedLines={4} onClose={vi.fn()} onPost={vi.fn()} />);

    expect(screen.getByText('Post the stocktake?')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Stock in the system becomes what you counted. The differences are recorded in the stock movements. A posted stocktake cannot be changed.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('What to do with them?')).toBeInTheDocument();
    expect(screen.getByLabelText('I did not count them: leave as is')).toBeInTheDocument();
  });

  it('leaves as is when asked to', async () => {
    const onPost = vi.fn();
    render(<StocktakePostDialog opened uncountedLines={4} onClose={vi.fn()} onPost={onPost} />);

    await userEvent.click(screen.getByLabelText('I did not count them: leave as is'));
    await userEvent.click(screen.getByRole('button', { name: 'Post' }));

    expect(onPost).toHaveBeenCalledWith('KEEP');
  });

  it('renders in Ukrainian', async () => {
    const onPost = vi.fn();
    render(<StocktakePostDialog opened uncountedLines={4} onClose={vi.fn()} onPost={onPost} />, { language: 'uk' });

    expect(screen.getByText('Провести ревізію?')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Залишки в програмі стануть такими, як ви порахували. Розбіжності запишуться в журнал руху товарів. Після проведення ревізію не можна змінити.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Не пораховано товарів: 4')).toBeInTheDocument();
    expect(screen.getByText('Що з ними зробити?')).toBeInTheDocument();
    expect(screen.getByLabelText('Я їх не рахував: залишити як є')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Скасувати' })).toBeInTheDocument();

    await userEvent.click(screen.getByLabelText('Їх немає в магазині: поставити залишок 0'));
    await userEvent.click(screen.getByRole('button', { name: 'Провести' }));

    expect(onPost).toHaveBeenCalledWith('ZERO');
  });
});
