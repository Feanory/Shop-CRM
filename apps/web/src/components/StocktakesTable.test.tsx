import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeStocktakeSummary } from '../test/fixtures';
import { render } from '../test/render';
import { StocktakesTable } from './StocktakesTable';

describe('StocktakesTable', () => {
  it('shows a hint when there are no stocktakes', () => {
    render(<StocktakesTable stocktakes={[]} onOpen={vi.fn()} />);

    expect(screen.getByText('Ревізій ще не було')).toBeInTheDocument();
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

    expect(screen.getByText('Бренд: Lavanda')).toBeInTheDocument();
    expect(screen.getByText('Весь магазин')).toBeInTheDocument();
    expect(screen.getAllByText('4 з 10')).toHaveLength(2);
    expect(screen.getByText('триває')).toBeInTheDocument();
    expect(screen.getByText('проведено')).toBeInTheDocument();
    expect(screen.getByText(/90,00/)).toBeInTheDocument();
    expect(screen.getByText(/20,50/)).toBeInTheDocument();
    expect(screen.queryByText(/11,00/)).not.toBeInTheDocument();
  });

  it('opens a stocktake on row click', async () => {
    const onOpen = vi.fn();
    const stocktake = makeStocktakeSummary();
    render(<StocktakesTable stocktakes={[stocktake]} onOpen={onOpen} />);

    await userEvent.click(screen.getByText('Бренд: Lavanda'));

    expect(onOpen).toHaveBeenCalledWith(stocktake);
  });
});
