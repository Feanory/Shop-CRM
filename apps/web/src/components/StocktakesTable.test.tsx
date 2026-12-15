import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { formatDateTime } from '../utils/date';
import { makeStocktakeSummary } from '../test/fixtures';
import { render } from '../test/render';
import { StocktakesTable } from './StocktakesTable';

describe('StocktakesTable', () => {
  it('shows a hint when there are no stocktakes', () => {
    render(<StocktakesTable stocktakes={[]} onOpen={vi.fn()} />);

    expect(screen.getByText('No stocktakes yet')).toBeInTheDocument();
  });

  it('shows scope, progress, status, and money only for posted ones', () => {
    const stocktakes = [
      makeStocktakeSummary({ id: 2, shortageCost: '11.00' }),
      makeStocktakeSummary({
        id: 1,
        scope: 'ALL',
        scopeValue: null,
        status: 'POSTED',
        postedAt: '2026-11-19T12:00:00.000Z',
        shortageCost: '90.00',
        surplusCost: '20.50',
      }),
    ];
    render(<StocktakesTable stocktakes={stocktakes} onOpen={vi.fn()} />);

    expect(screen.getByText('Brand: Lavanda')).toBeInTheDocument();
    expect(screen.getByText('Whole store')).toBeInTheDocument();
    expect(screen.getAllByText('4 of 10')).toHaveLength(2);
    expect(screen.getByText('in progress')).toBeInTheDocument();
    expect(screen.getByText('posted')).toBeInTheDocument();
    expect(screen.getByText(/90\.00 UAH/)).toBeInTheDocument();
    expect(screen.getByText(/20\.50 UAH/)).toBeInTheDocument();
    expect(screen.queryByText(/11\.00/)).not.toBeInTheDocument();
  });

  it('opens a stocktake on row click', async () => {
    const onOpen = vi.fn();
    const stocktake = makeStocktakeSummary();
    render(<StocktakesTable stocktakes={[stocktake]} onOpen={onOpen} />);

    await userEvent.click(screen.getByText('Brand: Lavanda'));

    expect(onOpen).toHaveBeenCalledWith(stocktake);
  });

  it('shows the column headers in English', () => {
    render(<StocktakesTable stocktakes={[makeStocktakeSummary()]} onOpen={vi.fn()} />);

    for (const header of ['№', 'Date', 'What was counted', 'Counted', 'Shortage', 'Surplus', 'Status']) {
      expect(screen.getByRole('columnheader', { name: header })).toBeInTheDocument();
    }
  });

  it('shows the date in the English format', () => {
    render(<StocktakesTable stocktakes={[makeStocktakeSummary()]} onOpen={vi.fn()} />);

    expect(screen.getByText(formatDateTime('2026-11-19T09:00:00.000Z', 'en'))).toBeInTheDocument();
  });

  it('renders the list in Ukrainian', () => {
    const stocktakes = [
      makeStocktakeSummary({ id: 2 }),
      makeStocktakeSummary({
        id: 1,
        scope: 'CATEGORY',
        scopeValue: 'Мило',
        status: 'POSTED',
        postedAt: '2026-11-19T12:00:00.000Z',
        shortageCost: '1234.50',
        surplusCost: '20.00',
      }),
    ];
    render(<StocktakesTable stocktakes={stocktakes} onOpen={vi.fn()} />, { language: 'uk' });

    for (const header of ['№', 'Дата', 'Що рахували', 'Пораховано', 'Недостача', 'Надлишок', 'Статус']) {
      expect(screen.getByRole('columnheader', { name: header })).toBeInTheDocument();
    }
    expect(screen.getByText('Бренд: Lavanda')).toBeInTheDocument();
    expect(screen.getByText('Категорія: Мило')).toBeInTheDocument();
    expect(screen.getAllByText('4 з 10')).toHaveLength(2);
    expect(screen.getByText('триває')).toBeInTheDocument();
    expect(screen.getByText('проведено')).toBeInTheDocument();
    expect(screen.getByText(/1\s234,50 грн/)).toBeInTheDocument();
    expect(screen.getByText(formatDateTime('2026-11-19T12:00:00.000Z', 'uk'))).toBeInTheDocument();
  });

  it('shows the empty hint in Ukrainian', () => {
    render(<StocktakesTable stocktakes={[]} onOpen={vi.fn()} />, { language: 'uk' });

    expect(screen.getByText('Ревізій ще не було')).toBeInTheDocument();
  });
});
