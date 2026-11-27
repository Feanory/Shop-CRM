import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDiscountedLines } from '../../api/reports';
import { render } from '../../test/render';
import type { DiscountedLine } from '../../types/reports';
import { notifyError } from '../../utils/notify';
import { DiscountsReport } from './DiscountsReport';

vi.mock('../../api/reports', () => ({ getDiscountedLines: vi.fn() }));
vi.mock('../../utils/notify', () => ({ notifyError: vi.fn() }));

const line = (overrides: Partial<DiscountedLine>): DiscountedLine => ({
  id: 1,
  quantity: 2,
  price: '450.00',
  discount: '90.00',
  sale: { id: 412, createdAt: '2026-11-27T10:00:00.000Z' },
  product: { id: 1, sku: '07599', name: 'Крем BBW', brand: 'BBW' },
  ...overrides,
});

beforeEach(() => {
  vi.mocked(getDiscountedLines)
    .mockReset()
    .mockResolvedValue([
      line({}),
      line({
        id: 2,
        quantity: 1,
        price: '120.00',
        discount: '20.00',
        sale: { id: 415, createdAt: '2026-11-27T12:00:00.000Z' },
        product: { id: 2, sku: '09032', name: 'Мило лаванда', brand: null },
      }),
    ]);
  vi.mocked(notifyError).mockReset();
});

describe('DiscountsReport', () => {
  it('lists discounted lines with the discount share and what was paid', async () => {
    render(<DiscountsReport />);

    const row = (await screen.findByText('Крем BBW')).closest('tr')!;
    expect(row).toHaveTextContent('№412');
    expect(row).toHaveTextContent('07599');
    expect(row).toHaveTextContent(/−90,00 грн \(10,0 %\)/);
    expect(row).toHaveTextContent(/810,00 грн/);
    expect(getDiscountedLines).toHaveBeenCalledWith(expect.objectContaining({ from: expect.any(String) }));
  });

  it('sums quantity, discount and paid amount', async () => {
    render(<DiscountsReport />);
    await screen.findByText('Крем BBW');

    const totals = screen.getByRole('row', { name: 'Разом' });
    expect(within(totals).getByText('3')).toBeInTheDocument();
    // 110 off 1020 before discounts
    expect(totals).toHaveTextContent(/−110,00 грн \(10,8 %\)/);
    expect(totals).toHaveTextContent(/910,00 грн/);
  });

  it('shows a hint when there were no discounts', async () => {
    vi.mocked(getDiscountedLines).mockResolvedValue([]);
    render(<DiscountsReport />);

    expect(await screen.findByText('За цей період знижок не було')).toBeInTheDocument();
  });

  it('reloads for another period', async () => {
    render(<DiscountsReport />);
    await screen.findByText('Крем BBW');

    await userEvent.click(screen.getByText('Сьогодні'));

    await vi.waitFor(() => expect(getDiscountedLines).toHaveBeenCalledTimes(2));
  });
});
