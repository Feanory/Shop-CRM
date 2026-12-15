import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { TablePager } from './TablePager';

describe('TablePager', () => {
  it('shows which rows are on the page', () => {
    render(<TablePager page={2} pageSize={50} total={1050} onPageChange={vi.fn()} onPageSizeChange={vi.fn()} />);

    expect(screen.getByText('Showing 51–100 of 1050')).toBeInTheDocument();
  });

  it('handles an empty list and a short last page', () => {
    const { rerender } = render(
      <TablePager page={1} pageSize={50} total={0} onPageChange={vi.fn()} onPageSizeChange={vi.fn()} />,
    );
    expect(screen.getByText('Showing 0–0 of 0')).toBeInTheDocument();

    rerender(<TablePager page={3} pageSize={25} total={60} onPageChange={vi.fn()} onPageSizeChange={vi.fn()} />);
    expect(screen.getByText('Showing 51–60 of 60')).toBeInTheDocument();
  });

  it('changes page and page size', async () => {
    const onPageChange = vi.fn();
    const onPageSizeChange = vi.fn();
    render(
      <TablePager
        page={1}
        pageSize={50}
        total={1050}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: '2' }));
    await userEvent.click(screen.getByRole('combobox', { name: 'Rows per page' }));
    await userEvent.click(await screen.findByRole('option', { name: '100 / page' }));

    expect(onPageChange).toHaveBeenCalledWith(2);
    expect(onPageSizeChange).toHaveBeenCalledWith(100);
  });

  it('offers the page sizes in English', async () => {
    render(<TablePager page={1} pageSize={50} total={1050} onPageChange={vi.fn()} onPageSizeChange={vi.fn()} />);

    await userEvent.click(screen.getByRole('combobox', { name: 'Rows per page' }));

    for (const label of ['25 / page', '50 / page', '100 / page', '200 / page']) {
      expect(await screen.findByRole('option', { name: label })).toBeInTheDocument();
    }
  });

  it('renders in Ukrainian', async () => {
    const onPageSizeChange = vi.fn();
    render(
      <TablePager page={2} pageSize={50} total={1050} onPageChange={vi.fn()} onPageSizeChange={onPageSizeChange} />,
      { language: 'uk' },
    );

    expect(screen.getByText('Показано 51–100 з 1050')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('combobox', { name: 'Рядків на сторінці' }));
    expect(await screen.findByRole('option', { name: '50 / стор.' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('option', { name: '100 / стор.' }));
    expect(onPageSizeChange).toHaveBeenCalledWith(100);
  });
});
