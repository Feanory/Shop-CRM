import type { Product } from '@crm/shared';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { makeProduct, makeSupplier } from '../test/fixtures';
import { render } from '../test/render';
import type { ReceiptDraft } from '../types/receipt';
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
}

/** Keeps the draft and the search text in state, like the page does. */
const Harness = ({
  initial = emptyReceiptDraft,
  searchResults = [],
  readOnly = false,
  onChange = vi.fn(),
  onScan = vi.fn(),
  onNewProduct = vi.fn(),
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
    />
  );
};

describe('ReceiptEditor', () => {
  it('fills the header: supplier and invoice number', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);

    await userEvent.click(screen.getByRole('combobox', { name: 'Постачальник' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Аромат ТОВ' }));
    await userEvent.type(screen.getByLabelText('Номер накладної постачальника'), 'РН-7');

    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ supplierId: 1, invoiceNumber: 'РН-7' }));
  });

  it('passes scanned barcodes to the page', async () => {
    const onScan = vi.fn();
    render(<Harness onScan={onScan} />);

    await userEvent.type(screen.getByPlaceholderText(/Скануйте штрихкод/), '4820000000001{Enter}');

    expect(onScan).toHaveBeenCalledWith('4820000000001');
  });

  it('adds a found product as a line and clears the search', async () => {
    render(<Harness searchResults={[soap]} />);

    await userEvent.type(screen.getByLabelText('Пошук товару'), 'мило');
    await userEvent.click(screen.getByText(/залишок 10/));

    expect(screen.getByLabelText('Кількість: Мило')).toHaveValue('1');
    expect(screen.getByLabelText('Пошук товару')).toHaveValue('');
    expect(screen.getByText('Позицій: 1')).toBeInTheDocument();
    expect(screen.getByText(/Разом: 30,00/)).toBeInTheDocument();
  });

  it('updates the total when a line changes and removes lines', async () => {
    render(<Harness initial={withSoap} />);
    expect(screen.getByText(/Разом: 60,00/)).toBeInTheDocument();

    const quantity = screen.getByLabelText('Кількість: Мило');
    await userEvent.clear(quantity);
    await userEvent.type(quantity, '3');
    expect(screen.getByText(/Разом: 90,00/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Прибрати: Мило' }));
    expect(screen.getByText('Позицій: 0')).toBeInTheDocument();
  });

  it('offers to create a product that is not in the catalog', async () => {
    const onNewProduct = vi.fn();
    render(<Harness onNewProduct={onNewProduct} />);

    await userEvent.click(screen.getByRole('button', { name: 'Новий товар' }));

    expect(onNewProduct).toHaveBeenCalled();
  });

  it('locks everything for a posted receipt', () => {
    render(<Harness initial={withSoap} readOnly />);

    expect(screen.getByLabelText('Номер накладної постачальника')).toBeDisabled();
    expect(screen.queryByPlaceholderText(/Скануйте штрихкод/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Новий товар' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Кількість: Мило')).not.toBeInTheDocument();
  });
});
