import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { makeProduct } from '../test/fixtures';
import { render } from '../test/render';
import type { ReceiptLine } from '../types/receipt';
import { updateLine } from '../utils/receiptDraft';
import { ReceiptLinesTable } from './ReceiptLinesTable';

const soap = makeProduct({ id: 1, name: 'Мило', stock: 10, purchasePrice: '30.00', retailPrice: '50.00' });
const soapLine: ReceiptLine = { product: soap, quantity: 2, unitCost: 30, retailPrice: '' };

/** Keeps the lines in state, like the page does, so typing into the inputs works. */
const Editable = ({ onRemoveLine = vi.fn() }: { onRemoveLine?: (productId: number) => void }) => {
  const [lines, setLines] = useState([soapLine]);
  return (
    <ReceiptLinesTable
      lines={lines}
      onChangeLine={(productId, changes) => setLines((current) => updateLine(current, productId, changes))}
      onRemoveLine={onRemoveLine}
    />
  );
};

describe('ReceiptLinesTable', () => {
  it('shows a hint while the receipt is empty', () => {
    render(<ReceiptLinesTable lines={[]} onChangeLine={vi.fn()} onRemoveLine={vi.fn()} />);

    expect(screen.getByText('No products yet. Scan a barcode or find a product by name.')).toBeInTheDocument();
  });

  it('shows the line total and the markup over the current retail price', () => {
    render(<Editable />);

    expect(screen.getByText('Мило')).toBeInTheDocument();
    expect(screen.getByText(/60\.00 UAH/)).toBeInTheDocument();
    expect(screen.getByText('66.7%')).toBeInTheDocument();
  });

  it('recalculates when quantity, cost or retail price change', async () => {
    render(<Editable />);

    const quantity = screen.getByLabelText('Quantity: Мило');
    await userEvent.clear(quantity);
    await userEvent.type(quantity, '4');
    expect(screen.getByText(/120\.00 UAH/)).toBeInTheDocument();

    const cost = screen.getByLabelText('Purchase price: Мило');
    await userEvent.clear(cost);
    await userEvent.type(cost, '25');
    expect(screen.getByText(/100\.00 UAH/)).toBeInTheDocument();
    expect(screen.getByText('100.0%')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Retail price: Мило'), '75');
    expect(screen.getByText('200.0%')).toBeInTheDocument();
  });

  it('removes a line', async () => {
    const onRemoveLine = vi.fn();
    render(<Editable onRemoveLine={onRemoveLine} />);

    await userEvent.click(screen.getByRole('button', { name: 'Remove: Мило' }));

    expect(onRemoveLine).toHaveBeenCalledWith(1);
  });

  it('shows a posted receipt as text without inputs', () => {
    render(<ReceiptLinesTable lines={[soapLine]} readOnly onChangeLine={vi.fn()} onRemoveLine={vi.fn()} />);

    expect(screen.queryByLabelText('Quantity: Мило')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove: Мило' })).not.toBeInTheDocument();
    expect(screen.getByText(/30\.00 UAH/)).toBeInTheDocument();
    expect(screen.getByText(/50\.00 UAH/)).toBeInTheDocument();
  });

  it('AC-20: marks a line taken from the supplier memory', () => {
    const fromMemory: ReceiptLine = { ...soapLine, fromMemory: true };
    render(<ReceiptLinesTable lines={[fromMemory]} onChangeLine={vi.fn()} onRemoveLine={vi.fn()} />);

    expect(screen.getByText('From memory')).toBeInTheDocument();
  });

  it('shows no memory badge for an ordinary line', () => {
    render(<ReceiptLinesTable lines={[soapLine]} onChangeLine={vi.fn()} onRemoveLine={vi.fn()} />);

    expect(screen.queryByText('From memory')).not.toBeInTheDocument();
  });

  it('shows the column headers in English', () => {
    render(<Editable />);

    for (const header of ['Product', 'Stock', 'Qty', 'Purchase price, UAH', 'Total', 'Retail price, UAH', 'Markup']) {
      expect(screen.getByRole('columnheader', { name: header })).toBeInTheDocument();
    }
  });

  it('shows no markup for a zero cost', () => {
    const free: ReceiptLine = { ...soapLine, unitCost: 0 };
    render(<ReceiptLinesTable lines={[free]} onChangeLine={vi.fn()} onRemoveLine={vi.fn()} />);

    expect(screen.getByText('—')).toBeInTheDocument();
  });

  it('renders the table in Ukrainian: headers, labels, money and markup', () => {
    const fromMemory: ReceiptLine = { ...soapLine, fromMemory: true };
    render(<ReceiptLinesTable lines={[fromMemory]} onChangeLine={vi.fn()} onRemoveLine={vi.fn()} />, {
      language: 'uk',
    });

    for (const header of ['Товар', 'Залишок', 'К-сть', 'Закупівля, грн', 'Сума', 'Роздрібна, грн', 'Націнка']) {
      expect(screen.getByRole('columnheader', { name: header })).toBeInTheDocument();
    }
    expect(screen.getByLabelText('Кількість: Мило')).toBeInTheDocument();
    expect(screen.getByLabelText('Ціна закупівлі: Мило')).toBeInTheDocument();
    expect(screen.getByLabelText('Роздрібна ціна: Мило')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Прибрати: Мило' })).toBeInTheDocument();
    expect(screen.getByText("З пам'яті")).toBeInTheDocument();
    expect(screen.getByText(/60,00 грн/)).toBeInTheDocument();
    expect(screen.getByText('66,7 %')).toBeInTheDocument();
  });

  it('shows the hint and a posted receipt in Ukrainian', () => {
    const { unmount } = render(<ReceiptLinesTable lines={[]} onChangeLine={vi.fn()} onRemoveLine={vi.fn()} />, {
      language: 'uk',
    });
    expect(
      screen.getByText('Товарів ще немає. Відскануйте штрихкод або знайдіть товар за назвою.'),
    ).toBeInTheDocument();
    unmount();

    render(<ReceiptLinesTable lines={[soapLine]} readOnly onChangeLine={vi.fn()} onRemoveLine={vi.fn()} />, {
      language: 'uk',
    });
    expect(screen.getByText(/30,00 грн/)).toBeInTheDocument();
    expect(screen.getByText(/50,00 грн/)).toBeInTheDocument();
  });
});
