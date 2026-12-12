import type { Product } from '@crm/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeProduct } from '../test/fixtures';
import { render } from '../test/render';
import type { PendingInvoiceLine } from '../types/receipt';
import { PendingInvoiceLines } from './PendingInvoiceLines';

const gel = makeProduct({ id: 7, name: 'Гель Teakwood', sku: 'G-7' });
const spray = makeProduct({ id: 8, name: 'Спрей Teakwood', sku: 'S-8' });
const other = makeProduct({ id: 9, name: 'Інший гель', sku: 'O-9' });

const pending = (overrides: Partial<PendingInvoiceLine> = {}): PendingInvoiceLine => ({
  key: 'p1',
  itemNo: '028004921',
  scent: 'Mahogany Teakwood',
  type: 'PocketBac Hand Sanitizer',
  typeUk: 'Санітайзер',
  quantity: 5,
  unitCost: '40.82',
  status: 'check',
  product: null,
  candidates: [],
  ...overrides,
});

interface Handlers {
  onConfirm?: (key: string, product: Product) => void;
  onCreateProduct?: (key: string) => void;
  onRemove?: (key: string) => void;
  searchResults?: Product[];
}

const renderLines = (lines: PendingInvoiceLine[], handlers: Handlers = {}) =>
  render(
    <PendingInvoiceLines
      lines={lines}
      search=""
      onSearchChange={vi.fn()}
      searchResults={handlers.searchResults ?? []}
      onConfirm={handlers.onConfirm ?? vi.fn()}
      onCreateProduct={handlers.onCreateProduct ?? vi.fn()}
      onRemove={handlers.onRemove ?? vi.fn()}
    />,
  );

describe('PendingInvoiceLines', () => {
  it('renders nothing when there are no lines', () => {
    const { container } = renderLines([]);

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(container).not.toHaveTextContent('Видалити');
  });

  it('AC-21: shows the invoice name, quantity, price and the check badge', () => {
    renderLines([pending()]);

    expect(screen.getByText('Mahogany Teakwood · PocketBac Hand Sanitizer · Item No 028004921')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByText(/40,82/)).toBeInTheDocument();
    expect(screen.getByText('Перевірте')).toBeInTheDocument();
  });

  it('AC-23: shows the notFound badge and the invoice name', () => {
    renderLines([pending({ status: 'notFound' })]);

    expect(screen.getByText('Не знайдено')).toBeInTheDocument();
    expect(screen.getByText('Mahogany Teakwood · PocketBac Hand Sanitizer · Item No 028004921')).toBeInTheDocument();
  });

  it('skips missing parts of the invoice name and shows a dash for an empty price', () => {
    renderLines([pending({ scent: null, itemNo: null, unitCost: null })]);

    expect(screen.getByText('PocketBac Hand Sanitizer')).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
  });

  it('AC-21: a line with one product shows its name and confirms it', async () => {
    const onConfirm = vi.fn();
    renderLines([pending({ product: gel })], { onConfirm });

    expect(screen.getByText('Гель Teakwood')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Підтвердити' }));

    expect(onConfirm).toHaveBeenCalledWith('p1', gel);
  });

  it('AC-22: a line with candidates lets the user choose one', async () => {
    const onConfirm = vi.fn();
    renderLines([pending({ candidates: [gel, spray] })], { onConfirm });

    await userEvent.click(screen.getByRole('combobox'));
    await userEvent.click(await screen.findByRole('option', { name: 'Спрей Teakwood' }));

    expect(onConfirm).toHaveBeenCalledWith('p1', spray);
  });

  it('AC-23: "Інший товар" opens the product search and a pick confirms that product', async () => {
    const onConfirm = vi.fn();
    renderLines([pending()], { onConfirm, searchResults: [other] });

    expect(screen.queryByLabelText('Пошук товару')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Інший товар' }));
    expect(screen.getByLabelText('Пошук товару')).toBeInTheDocument();
    await userEvent.click(screen.getByText('Інший гель'));

    expect(onConfirm).toHaveBeenCalledWith('p1', other);
  });

  it('AC-23: "Створити товар" is only on notFound lines and reports the line key', async () => {
    const onCreateProduct = vi.fn();
    renderLines([pending({ key: 'a', status: 'check' }), pending({ key: 'b', status: 'notFound' })], {
      onCreateProduct,
    });

    const buttons = screen.getAllByRole('button', { name: 'Створити товар' });
    expect(buttons).toHaveLength(1);
    await userEvent.click(buttons[0]);

    expect(onCreateProduct).toHaveBeenCalledWith('b');
  });

  it('AC-23: "Видалити" removes the line by key', async () => {
    const onRemove = vi.fn();
    renderLines([pending({ key: 'a' }), pending({ key: 'b', itemNo: '111' })], { onRemove });

    const row = screen.getByText(/Item No 111/).closest('tr') as HTMLElement;
    await userEvent.click(within(row).getByRole('button', { name: 'Видалити' }));

    expect(onRemove).toHaveBeenCalledWith('b');
  });

  it('has no quantity or price inputs', () => {
    renderLines([pending({ product: gel })]);

    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Кількість/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Ціна закупівлі/)).not.toBeInTheDocument();
  });
});
