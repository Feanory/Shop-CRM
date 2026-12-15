import type { OrderList, OrderListItem } from '@crm/shared';
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { i18n } from '../i18n';
import { render } from '../test/render';
import { OrderListTable } from './OrderListTable';

const item = (overrides: Partial<OrderListItem>): OrderListItem => ({
  productId: 1,
  sku: 'KL-101',
  name: 'Мус для волосся',
  brand: 'Kallos',
  stock: 4,
  sold: 30,
  order: 10,
  sum: '1200.00',
  ...overrides,
});

const list = (overrides: Partial<OrderList>): OrderList => ({
  days: 14,
  brand: null,
  items: [item({})],
  total: '1200.00',
  ...overrides,
});

describe('OrderListTable', () => {
  it('AC-12: has the columns Product, Stock, Sold in 30 days, To order, Total', () => {
    render(<OrderListTable list={list({})} onCopy={vi.fn()} />);

    for (const label of ['Product', 'Stock', 'Sold in 30 days', 'To order', 'Total']) {
      expect(screen.getByRole('columnheader', { name: label })).toBeInTheDocument();
    }
  });

  it('AC-12: shows name with sku, stock, sold, order and the sum as money', () => {
    render(<OrderListTable list={list({})} onCopy={vi.fn()} />);

    const row = screen.getByRole('row', { name: /Мус для волосся/ });
    expect(row).toHaveTextContent('Мус для волосся');
    expect(row).toHaveTextContent('KL-101');
    const cells = within(row).getAllByRole('cell');
    expect(cells[1]).toHaveTextContent('4');
    expect(cells[2]).toHaveTextContent('30');
    expect(cells[3]).toHaveTextContent('10');
    expect(cells[4]).toHaveTextContent('1,200.00 UAH');
  });

  it('AC-12: shows the "Total" row with the total', () => {
    render(<OrderListTable list={list({})} onCopy={vi.fn()} />);

    const total = screen.getByRole('row', { name: 'Total' });
    expect(total).toHaveTextContent('1,200.00 UAH');
    expect(within(total).getByRole('cell', { name: 'Total' })).toBeInTheDocument();
  });

  it('AC-12: shows "—" instead of a sum when the purchase price is 0', () => {
    const items = [item({}), item({ productId: 2, sku: 'AB-1', name: 'Шампунь', sum: null })];
    render(<OrderListTable list={list({ items })} onCopy={vi.fn()} />);

    const row = screen.getByRole('row', { name: /Шампунь/ });
    expect(within(row).getAllByRole('cell')[4]).toHaveTextContent('—');
  });

  it('AC-12: shows "—" in "Total" when the total is null', () => {
    render(<OrderListTable list={list({ items: [item({ sum: null })], total: null })} onCopy={vi.fn()} />);

    const total = screen.getByRole('row', { name: 'Total' });
    expect(total).toHaveTextContent('—');
    expect(total).not.toHaveTextContent('UAH');
  });

  it('AC-17: titles the table with the number of days', () => {
    render(<OrderListTable list={list({ days: 7 })} onCopy={vi.fn()} />);

    expect(screen.getByText('Stock for 7 days')).toBeInTheDocument();
  });

  it.each([
    [1, 'Stock for 1 day'],
    [2, 'Stock for 2 days'],
    [5, 'Stock for 5 days'],
    [21, 'Stock for 21 days'],
  ])('AC-17: English title for %i days is "%s"', (days, title) => {
    render(<OrderListTable list={list({ days })} onCopy={vi.fn()} />);

    expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
  });

  it.each([
    [1, 'Запас на 1 день'],
    [2, 'Запас на 2 дні'],
    [5, 'Запас на 5 днів'],
    [21, 'Запас на 21 день'],
  ])('Ukrainian title for %i days is "%s"', (days, title) => {
    render(<OrderListTable list={list({ days })} onCopy={vi.fn()} />, { language: 'uk' });

    expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
  });

  it('AC-19: adds the brand to the title', () => {
    render(<OrderListTable list={list({ brand: 'Kallos' })} onCopy={vi.fn()} />);

    expect(screen.getByText('Stock for 14 days · Kallos')).toBeInTheDocument();
  });

  it('AC-13: calls onCopy when "Copy" is pressed', async () => {
    const onCopy = vi.fn();
    render(<OrderListTable list={list({})} onCopy={onCopy} />);

    await userEvent.click(screen.getByRole('button', { name: 'Copy' }));

    expect(onCopy).toHaveBeenCalledTimes(1);
  });

  it('cannot copy an empty list', () => {
    render(<OrderListTable list={list({ items: [], total: null })} onCopy={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Copy' })).toBeDisabled();
    expect(screen.getByText('Nothing to order')).toBeInTheDocument();
    expect(screen.queryByText('Замовляти нічого не треба')).not.toBeInTheDocument();
  });

  it('renders in Ukrainian with Ukrainian money', () => {
    render(<OrderListTable list={list({})} onCopy={vi.fn()} />, { language: 'uk' });

    for (const label of ['Товар', 'Залишок', 'Продано за 30 днів', 'Замовити', 'Сума']) {
      expect(screen.getByRole('columnheader', { name: label })).toBeInTheDocument();
    }
    const total = screen.getByRole('row', { name: 'Разом' });
    expect(total).toHaveTextContent(/1\s200,00 грн/);
    expect(within(total).getByRole('cell', { name: 'Разом' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Скопіювати' })).toBeInTheDocument();
  });

  it('says there is nothing to order in Ukrainian', () => {
    render(<OrderListTable list={list({ items: [], total: null })} onCopy={vi.fn()} />, { language: 'uk' });

    expect(screen.getByText('Замовляти нічого не треба')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Скопіювати' })).toBeDisabled();
  });

  it('follows a language switch', async () => {
    render(<OrderListTable list={list({ days: 2 })} onCopy={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'Stock for 2 days' })).toBeInTheDocument();

    await act(() => i18n.changeLanguage('uk'));

    expect(screen.getByRole('heading', { name: 'Запас на 2 дні' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Скопіювати' })).toBeInTheDocument();
  });

  it('shows names as stored', () => {
    render(<OrderListTable list={list({ items: [item({ name: '{{x}} $t(common.cancel) <b>' })] })} onCopy={vi.fn()} />);

    expect(screen.getByText('{{x}} $t(common.cancel) <b>')).toBeInTheDocument();
  });
});
