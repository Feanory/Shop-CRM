import type { Product } from '@crm/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { makeProduct, makeSupplier } from '../test/fixtures';
import { render } from '../test/render';
import type { ReceiptDraft } from '../types/receipt';
import type { PendingInvoiceLine } from '../types/receipt';
import { emptyReceiptDraft } from '../utils/receiptDraft';
import { ReceiptEditor } from './ReceiptEditor';

const soap = makeProduct({ id: 1, name: 'Мило', purchasePrice: '30.00', retailPrice: '50.00' });
const withSoap: ReceiptDraft = {
  ...emptyReceiptDraft,
  lines: [{ product: soap, quantity: 2, unitCost: 30, retailPrice: '' }],
};

interface HarnessProps {
  initial?: ReceiptDraft;
  searchResults?: Product[];
  readOnly?: boolean;
  onChange?: (draft: ReceiptDraft) => void;
  onScan?: (barcode: string) => void;
  onNewProduct?: () => void;
  onRecognize?: () => void;
  onConfirmPending?: (key: string, product: Product) => void;
  onCreatePendingProduct?: (key: string) => void;
  onRemovePending?: (key: string) => void;
  pendingSearchKey?: string | null;
  pendingSearch?: string;
  onPendingSearchChange?: (key: string, text: string) => void;
  pendingSearchResults?: Product[];
}

const pendingLine: PendingInvoiceLine = {
  key: 'p1',
  itemNo: '028004921',
  scent: 'Mahogany Teakwood',
  type: 'PocketBac Hand Sanitizer',
  typeUk: 'Санітайзер',
  quantity: 5,
  unitCost: '40.82',
  status: 'notFound',
  product: null,
  candidates: [],
};
const withPending: ReceiptDraft = { ...emptyReceiptDraft, pendingLines: [pendingLine] };

/** Keeps the draft and the search text in state, like the page does. */
const Harness = ({
  initial = emptyReceiptDraft,
  searchResults = [],
  readOnly = false,
  onChange = vi.fn(),
  onScan = vi.fn(),
  onNewProduct = vi.fn(),
  onRecognize,
  onConfirmPending,
  onCreatePendingProduct,
  onRemovePending,
  pendingSearchKey = null,
  pendingSearch = '',
  onPendingSearchChange = vi.fn(),
  pendingSearchResults = [],
}: HarnessProps) => {
  const [draft, setDraft] = useState(initial);
  const [search, setSearch] = useState('');

  const handleChange = (next: ReceiptDraft) => {
    setDraft(next);
    onChange(next);
  };

  return (
    <ReceiptEditor
      draft={draft}
      onChange={handleChange}
      suppliers={[makeSupplier()]}
      readOnly={readOnly}
      onScan={onScan}
      search={search}
      onSearchChange={setSearch}
      searchResults={searchResults}
      onNewProduct={onNewProduct}
      onRecognize={onRecognize}
      onConfirmPending={onConfirmPending}
      onCreatePendingProduct={onCreatePendingProduct}
      onRemovePending={onRemovePending}
      pendingSearchKey={pendingSearchKey}
      pendingSearch={pendingSearch}
      onPendingSearchChange={onPendingSearchChange}
      pendingSearchResults={pendingSearchResults}
    />
  );
};

describe('ReceiptEditor', () => {
  it('fills the header: supplier and invoice number', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);

    await userEvent.click(screen.getByRole('combobox', { name: 'Supplier' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Аромат ТОВ' }));
    await userEvent.type(screen.getByLabelText('Supplier invoice number'), 'РН-7');

    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ supplierId: 1, invoiceNumber: 'РН-7' }));
  });

  it('passes scanned barcodes to the page', async () => {
    const onScan = vi.fn();
    render(<Harness onScan={onScan} />);

    await userEvent.type(screen.getByPlaceholderText(/Scan a barcode/), '4820000000001{Enter}');

    expect(onScan).toHaveBeenCalledWith('4820000000001');
  });

  it('adds a found product as a line and clears the search', async () => {
    render(<Harness searchResults={[soap]} />);

    await userEvent.type(screen.getByLabelText('Find a product'), 'мило');
    await userEvent.click(screen.getByText(/in stock 10/));

    expect(screen.getByLabelText('Quantity: Мило')).toHaveValue('1');
    expect(screen.getByLabelText('Find a product')).toHaveValue('');
    expect(screen.getByText('Items: 1')).toBeInTheDocument();
    expect(screen.getByText('Total: 30.00 UAH')).toBeInTheDocument();
  });

  it('updates the total when a line changes and removes lines', async () => {
    render(<Harness initial={withSoap} />);
    expect(screen.getByText('Total: 60.00 UAH')).toBeInTheDocument();

    const quantity = screen.getByLabelText('Quantity: Мило');
    await userEvent.clear(quantity);
    await userEvent.type(quantity, '3');
    expect(screen.getByText('Total: 90.00 UAH')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Remove: Мило' }));
    expect(screen.getByText('Items: 0')).toBeInTheDocument();
  });

  it('offers to create a product that is not in the catalog', async () => {
    const onNewProduct = vi.fn();
    render(<Harness onNewProduct={onNewProduct} />);

    await userEvent.click(screen.getByRole('button', { name: 'New product' }));

    expect(onNewProduct).toHaveBeenCalled();
  });

  it('locks everything for a posted receipt', () => {
    render(<Harness initial={withSoap} readOnly />);

    expect(screen.getByLabelText('Supplier invoice number')).toBeDisabled();
    expect(screen.queryByPlaceholderText(/Scan a barcode/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'New product' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Quantity: Мило')).not.toBeInTheDocument();
  });

  it('AC-1: shows "Recognise invoice" on an empty receipt and calls onRecognize', async () => {
    const onRecognize = vi.fn();
    render(<Harness onRecognize={onRecognize} />);

    await userEvent.click(screen.getByRole('button', { name: 'Recognise invoice' }));

    expect(onRecognize).toHaveBeenCalled();
  });

  it('AC-1: no recognize button without the onRecognize prop', () => {
    render(<Harness />);

    expect(screen.queryByRole('button', { name: 'Recognise invoice' })).not.toBeInTheDocument();
  });

  it('AC-1: no recognize button when the receipt has a line', () => {
    render(<Harness initial={withSoap} onRecognize={vi.fn()} />);

    expect(screen.queryByRole('button', { name: 'Recognise invoice' })).not.toBeInTheDocument();
  });

  it('AC-1: no recognize button while there are pending invoice lines', () => {
    render(<Harness initial={withPending} onRecognize={vi.fn()} />);

    expect(screen.queryByRole('button', { name: 'Recognise invoice' })).not.toBeInTheDocument();
  });

  it('AC-1: no recognize button on a posted receipt', () => {
    render(<Harness readOnly onRecognize={vi.fn()} />);

    expect(screen.queryByRole('button', { name: 'Recognise invoice' })).not.toBeInTheDocument();
  });

  it('renders pending invoice lines and passes their actions to the page', async () => {
    const onCreatePendingProduct = vi.fn();
    const onRemovePending = vi.fn();
    render(
      <Harness
        initial={withPending}
        onCreatePendingProduct={onCreatePendingProduct}
        onRemovePending={onRemovePending}
      />,
    );

    expect(screen.getByText(/Item No 028004921/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Створити товар' }));
    expect(onCreatePendingProduct).toHaveBeenCalledWith('p1');
    await userEvent.click(screen.getByRole('button', { name: 'Видалити' }));
    expect(onRemovePending).toHaveBeenCalledWith('p1');
  });

  it('confirms a pending line through onConfirmPending', async () => {
    const onConfirmPending = vi.fn();
    const suggested = { ...pendingLine, status: 'check' as const, product: soap };
    render(
      <Harness initial={{ ...emptyReceiptDraft, pendingLines: [suggested] }} onConfirmPending={onConfirmPending} />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Підтвердити' }));

    expect(onConfirmPending).toHaveBeenCalledWith('p1', soap);
  });

  it('AC-23: the pending search props are separate from the receipt search', async () => {
    const onPendingSearchChange = vi.fn();
    render(
      <Harness
        initial={withPending}
        searchResults={[]}
        pendingSearchKey="p1"
        pendingSearch="гель"
        pendingSearchResults={[soap]}
        onPendingSearchChange={onPendingSearchChange}
      />,
    );

    const main = screen.getByLabelText('Find a product');
    expect(main).toHaveValue('');
    const row = screen.getByText(/Item No 028004921/).closest('tr') as HTMLElement;
    const rowInput = within(row).getByRole('combobox');
    expect(rowInput).toHaveValue('гель');
    await userEvent.click(rowInput);
    expect(await screen.findByRole('option', { name: 'Мило' })).toBeInTheDocument();

    await userEvent.type(rowInput, 'а');
    expect(onPendingSearchChange).toHaveBeenLastCalledWith('p1', 'гельа');
    expect(main).toHaveValue('');
  });

  it('AC-23: choosing a pending search result goes to onConfirmPending', async () => {
    const onConfirmPending = vi.fn();
    render(
      <Harness
        initial={withPending}
        pendingSearchKey="p1"
        pendingSearch="мил"
        pendingSearchResults={[soap]}
        onConfirmPending={onConfirmPending}
      />,
    );

    const row = screen.getByText(/Item No 028004921/).closest('tr') as HTMLElement;
    await userEvent.click(within(row).getByRole('combobox'));
    await userEvent.click(await screen.findByRole('option', { name: 'Мило' }));

    expect(onConfirmPending).toHaveBeenCalledWith('p1', soap);
  });

  it('does not render the pending table when there are no pending lines', () => {
    render(<Harness initial={withSoap} />);

    expect(screen.queryByText('Перевірте')).not.toBeInTheDocument();
    expect(screen.queryByText('Не знайдено')).not.toBeInTheDocument();
  });

  it('shows the rounding difference with the invoice', () => {
    const recognized: ReceiptDraft = {
      ...withSoap,
      recognition: { expectedTotal: '59.88', differenceVisible: true },
    };
    render(<Harness initial={recognized} />);

    expect(screen.getByText('Difference from the invoice due to rounding: 0.12 UAH')).toBeInTheDocument();
  });

  it('hides the rounding difference when it is not visible', () => {
    const hidden: ReceiptDraft = {
      ...withSoap,
      recognition: { expectedTotal: '59.88', differenceVisible: false },
    };
    render(<Harness initial={hidden} />);

    expect(screen.queryByText(/Difference from the invoice/)).not.toBeInTheDocument();
  });

  it('shows the header in English: supplier placeholder, comment and the lock for a posted receipt', () => {
    render(<Harness />);

    expect(screen.getByRole('combobox', { name: 'Supplier' })).toHaveAttribute('placeholder', 'Not specified');
    expect(screen.getByLabelText('Comment')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New product' })).toBeInTheDocument();
    expect(screen.getByText('No products yet. Scan a barcode or find a product by name.')).toBeInTheDocument();
  });

  it('shows the whole editor in Ukrainian', async () => {
    render(<Harness initial={withSoap} />, { language: 'uk' });

    expect(screen.getByRole('combobox', { name: 'Постачальник' })).toHaveAttribute('placeholder', 'Не вказано');
    expect(screen.getByLabelText('Номер накладної постачальника')).toBeInTheDocument();
    expect(screen.getByLabelText('Коментар')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Новий товар' })).toBeInTheDocument();
    expect(screen.getByLabelText('Кількість: Мило')).toBeInTheDocument();
    expect(screen.getByText('Позицій: 1')).toBeInTheDocument();
    expect(screen.getByText('Разом: 60,00 грн')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Прибрати: Мило' }));
    expect(screen.getByText('Позицій: 0')).toBeInTheDocument();
  });

  it('shows "Розпізнати накладну" in Ukrainian on an empty receipt', () => {
    render(<Harness onRecognize={vi.fn()} />, { language: 'uk' });

    expect(screen.getByRole('button', { name: 'Розпізнати накладну' })).toBeInTheDocument();
  });

  it('shows the rounding difference in Ukrainian with the money format', () => {
    const recognized: ReceiptDraft = {
      ...withSoap,
      recognition: { expectedTotal: '59.88', differenceVisible: true },
    };
    render(<Harness initial={recognized} />, { language: 'uk' });

    expect(screen.getByText('Різниця з накладною через округлення: 0,12 грн')).toBeInTheDocument();
  });
});
