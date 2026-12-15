import type { Product } from '@crm/shared';
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { makeProduct } from '../test/fixtures';
import { i18n } from '../i18n';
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
  onSearchChange?: (key: string, text: string) => void;
  searchResults?: Product[];
  searchKey?: string | null;
  search?: string;
}

const renderLines = (lines: PendingInvoiceLine[], handlers: Handlers = {}, language: 'en' | 'uk' = 'en') =>
  render(
    <PendingInvoiceLines
      lines={lines}
      searchKey={handlers.searchKey ?? null}
      search={handlers.search ?? ''}
      onSearchChange={handlers.onSearchChange ?? vi.fn()}
      searchResults={handlers.searchResults ?? []}
      onConfirm={handlers.onConfirm ?? vi.fn()}
      onCreateProduct={handlers.onCreateProduct ?? vi.fn()}
      onRemove={handlers.onRemove ?? vi.fn()}
    />,
    { language },
  );

/** Keeps the search state like the page does. */
const StatefulLines = ({
  lines,
  searchResults,
  onSearchChange,
  onConfirm,
}: {
  lines: PendingInvoiceLine[];
  searchResults: Product[];
  onSearchChange: (key: string, text: string) => void;
  onConfirm: (key: string, product: Product) => void;
}) => {
  const [state, setState] = useState<{ key: string | null; text: string }>({ key: null, text: '' });
  return (
    <PendingInvoiceLines
      lines={lines}
      searchKey={state.key}
      search={state.text}
      onSearchChange={(key, text) => {
        onSearchChange(key, text);
        setState({ key, text });
      }}
      searchResults={searchResults}
      onConfirm={onConfirm}
      onCreateProduct={vi.fn()}
      onRemove={vi.fn()}
    />
  );
};

const rowOf = (itemNo: string) => screen.getByText(new RegExp(`Item No ${itemNo}`)).closest('tr') as HTMLElement;

describe('PendingInvoiceLines', () => {
  it('renders nothing when there are no lines', () => {
    const { container } = renderLines([]);

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(container).not.toHaveTextContent('Remove');
  });

  it('AC-21: shows the invoice name, quantity, price and the check badge', () => {
    renderLines([pending()]);

    expect(screen.getByText('Mahogany Teakwood · PocketBac Hand Sanitizer · Item No 028004921')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByText(/40\.82/)).toBeInTheDocument();
    expect(screen.getByText('Check')).toBeInTheDocument();
  });

  it('AC-23: shows the notFound badge and the invoice name', () => {
    renderLines([pending({ status: 'notFound' })]);

    expect(screen.getByText('Not found')).toBeInTheDocument();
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
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));

    expect(onConfirm).toHaveBeenCalledWith('p1', gel);
  });

  it('AC-22: with an empty input the row combobox lists the candidates and choosing one confirms it', async () => {
    const onConfirm = vi.fn();
    renderLines([pending({ candidates: [gel, spray] })], { onConfirm });

    const combobox = screen.getByRole('combobox');
    expect(combobox).toHaveAttribute('placeholder', 'Another product…');
    expect(combobox).toHaveValue('');
    await userEvent.click(combobox);
    expect(await screen.findByRole('option', { name: 'Гель Teakwood' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('option', { name: 'Спрей Teakwood' }));

    expect(onConfirm).toHaveBeenCalledWith('p1', spray);
  });

  it('AC-23: typing in the row input reports the row key and the text', async () => {
    const onSearchChange = vi.fn();
    renderLines([pending({ key: 'a' }), pending({ key: 'b', itemNo: '111' })], { onSearchChange });

    await userEvent.type(within(rowOf('111')).getByRole('combobox'), 'г');

    expect(onSearchChange).toHaveBeenLastCalledWith('b', 'г');
  });

  it('AC-23: results of the active row appear as options and choosing one confirms that row', async () => {
    const onConfirm = vi.fn();
    renderLines([pending({ candidates: [gel] })], {
      onConfirm,
      searchKey: 'p1',
      search: 'інш',
      searchResults: [other],
    });

    const combobox = screen.getByRole('combobox');
    expect(combobox).toHaveValue('інш');
    await userEvent.click(combobox);
    expect(await screen.findByRole('option', { name: 'Інший гель' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Гель Teakwood' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('option', { name: 'Інший гель' }));

    expect(onConfirm).toHaveBeenCalledWith('p1', other);
  });

  it('AC-23: only the active row shows the search text, the other row input stays empty', () => {
    renderLines([pending({ key: 'a' }), pending({ key: 'b', itemNo: '111' })], {
      searchKey: 'b',
      search: 'гель',
    });

    expect(within(rowOf('028004921')).getByRole('combobox')).toHaveValue('');
    expect(within(rowOf('111')).getByRole('combobox')).toHaveValue('гель');
  });

  it('AC-23: typing then choosing a result works end to end', async () => {
    const onConfirm = vi.fn();
    const onSearchChange = vi.fn();
    render(
      <StatefulLines
        lines={[pending()]}
        searchResults={[other]}
        onSearchChange={onSearchChange}
        onConfirm={onConfirm}
      />,
    );

    await userEvent.type(screen.getByRole('combobox'), 'інш');
    await userEvent.click(await screen.findByRole('option', { name: 'Інший гель' }));

    expect(onSearchChange).toHaveBeenLastCalledWith('p1', 'інш');
    expect(onConfirm).toHaveBeenCalledWith('p1', other);
  });

  it('has no "Another product" button, no candidates select and no ProductPicker', () => {
    renderLines([pending({ candidates: [gel, spray] })]);

    expect(screen.queryByRole('button', { name: 'Another product' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Candidates')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Find a product')).not.toBeInTheDocument();
    expect(screen.getAllByRole('combobox')).toHaveLength(1);
  });

  it('AC-23: "Create product" is only on notFound lines and reports the line key', async () => {
    const onCreateProduct = vi.fn();
    renderLines([pending({ key: 'a', status: 'check' }), pending({ key: 'b', status: 'notFound' })], {
      onCreateProduct,
    });

    const buttons = screen.getAllByRole('button', { name: 'Create product' });
    expect(buttons).toHaveLength(1);
    await userEvent.click(buttons[0]);

    expect(onCreateProduct).toHaveBeenCalledWith('b');
  });

  it('AC-23: "Remove" removes the line by key', async () => {
    const onRemove = vi.fn();
    renderLines([pending({ key: 'a' }), pending({ key: 'b', itemNo: '111' })], { onRemove });

    const row = screen.getByText(/Item No 111/).closest('tr') as HTMLElement;
    await userEvent.click(within(row).getByRole('button', { name: 'Remove' }));

    expect(onRemove).toHaveBeenCalledWith('b');
  });

  it('has no quantity or price inputs', () => {
    renderLines([pending({ product: gel })]);

    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Quantity/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Purchase price/)).not.toBeInTheDocument();
  });

  it('AC-20: shows the column headers in English', () => {
    renderLines([pending()]);

    for (const name of ['From the invoice', 'Qty', 'Price, UAH', 'Status', 'Product']) {
      expect(screen.getByRole('columnheader', { name })).toBeInTheDocument();
    }
    expect(screen.getByRole('combobox', { name: 'Another product' })).toBeInTheDocument();
  });

  it('AC-20: shows every text in Ukrainian, data stays as it is', () => {
    renderLines([pending({ status: 'notFound', product: gel })], {}, 'uk');

    for (const name of ['З накладної', 'К-сть', 'Ціна, грн', 'Статус', 'Товар']) {
      expect(screen.getByRole('columnheader', { name })).toBeInTheDocument();
    }
    expect(screen.getByText('Не знайдено')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Підтвердити' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Створити товар' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Видалити' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Інший товар' })).toHaveAttribute('placeholder', 'Інший товар…');
    expect(screen.getByText(/40,82/)).toBeInTheDocument();
    expect(screen.getByText('Mahogany Teakwood · PocketBac Hand Sanitizer · Item No 028004921')).toBeInTheDocument();
  });

  it('AC-20: shows the check badge in Ukrainian', () => {
    renderLines([pending({ status: 'check' })], {}, 'uk');

    expect(screen.getByText('Перевірте')).toBeInTheDocument();
  });

  it('AC-20: the empty-search message is "Nothing found" in English', async () => {
    renderLines([pending()], { searchKey: 'p1', search: 'zzz' });
    await userEvent.click(screen.getByRole('combobox'));

    expect(await screen.findByText('Nothing found')).toBeInTheDocument();
  });

  it('AC-20: the empty-search message is "Нічого не знайдено" in Ukrainian', async () => {
    renderLines([pending()], { searchKey: 'p1', search: 'zzz' }, 'uk');
    await userEvent.click(screen.getByRole('combobox'));

    expect(await screen.findByText('Нічого не знайдено')).toBeInTheDocument();
  });

  it('AC-20: switching the language re-renders the texts', async () => {
    renderLines([pending({ status: 'notFound' })]);
    expect(screen.getByText('Not found')).toBeInTheDocument();

    await act(async () => {
      await i18n.changeLanguage('uk');
    });

    expect(screen.getByText('Не знайдено')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Видалити' })).toBeInTheDocument();
  });

  it.each([
    ['en', 'Searching…'],
    ['uk', 'Шукаю…'],
  ] as const)('AC-20: shows the searching message while loading (%s)', async (language, text) => {
    render(
      <PendingInvoiceLines
        lines={[pending()]}
        searchKey="p1"
        search="zzz"
        onSearchChange={vi.fn()}
        searchResults={[]}
        searchLoading
        onConfirm={vi.fn()}
        onCreateProduct={vi.fn()}
        onRemove={vi.fn()}
      />,
      { language },
    );
    await userEvent.click(screen.getByRole('combobox'));

    expect(await screen.findByText(text)).toBeInTheDocument();
  });
});
