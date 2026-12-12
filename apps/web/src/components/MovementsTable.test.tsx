import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { render } from '../test/render';
import { MovementsTable, type MovementRow } from './MovementsTable';

const writeOff: MovementRow = {
  id: 1,
  type: 'WRITE_OFF',
  quantity: -2,
  unitCost: '30.00',
  note: 'Брак',
  createdAt: '2026-11-13T10:00:00.000Z',
  product: { sku: '07207', name: 'A Thousand Wishes lotion' },
};

describe('MovementsTable', () => {
  it('shows operation, signed quantity, cost and note', () => {
    render(
      <MovementsTable movements={[writeOff, { ...writeOff, id: 2, type: 'RECEIPT', quantity: 5, unitCost: null }]} />,
    );

    expect(screen.getByText('Списання')).toBeInTheDocument();
    expect(screen.getByText('-2')).toBeInTheDocument();
    expect(screen.getByText('+5')).toBeInTheDocument();
    expect(screen.getByText(/30,00 грн/)).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.queryByText('A Thousand Wishes lotion', { exact: false })).not.toBeInTheDocument();
  });

  it('shows the product column in journal mode', () => {
    render(<MovementsTable movements={[writeOff]} withProduct />);

    expect(screen.getByRole('columnheader', { name: 'Товар' })).toBeInTheDocument();
    expect(screen.getByText('07207')).toBeInTheDocument();
  });

  it('shows a placeholder when empty', () => {
    render(<MovementsTable movements={[]} />);

    expect(screen.getByText('Рухів немає')).toBeInTheDocument();
  });

  it('AC-4: shows the receipt number before the note', () => {
    render(
      <MovementsTable
        movements={[{ ...writeOff, type: 'RETURN' as MovementRow['type'], saleId: 101, note: 'Алергія' }]}
      />,
    );

    expect(screen.getByText('Чек №101 · Алергія')).toBeInTheDocument();
  });

  it('AC-4: shows only the receipt number when there is no note', () => {
    render(<MovementsTable movements={[{ ...writeOff, saleId: 101, note: null }]} />);

    expect(screen.getByText('Чек №101')).toBeInTheDocument();
  });

  it('AC-4: shows only the note when there is no saleId', () => {
    render(<MovementsTable movements={[{ ...writeOff, saleId: null, note: 'Брак' }]} />);

    expect(screen.getByText('Брак')).toBeInTheDocument();
    expect(screen.queryByText(/Чек №/)).not.toBeInTheDocument();
  });

  it('AC-11: shows the cost column by default', () => {
    render(<MovementsTable movements={[writeOff]} />);

    expect(screen.getByRole('columnheader', { name: 'Собівартість' })).toBeInTheDocument();
    expect(screen.getByText(/30,00 грн/)).toBeInTheDocument();
  });

  it('AC-11: showCost={false} hides the cost column and values, keeps the rest', () => {
    const { unitCost: _hidden, ...withoutCost } = writeOff;
    render(<MovementsTable movements={[withoutCost as MovementRow]} showCost={false} />);

    expect(screen.queryByRole('columnheader', { name: 'Собівартість' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('columnheader')).toHaveLength(4);
    expect(screen.getByText('Списання')).toBeInTheDocument();
    expect(screen.getByText('-2')).toBeInTheDocument();
    expect(screen.getByText('Брак')).toBeInTheDocument();
    expect(screen.queryByText(/грн|NaN|undefined/)).not.toBeInTheDocument();
    expect(screen.queryByText('—')).not.toBeInTheDocument();
  });

  it('AC-11: showCost={false} hides cost even if the data carries it, in journal mode too', () => {
    render(<MovementsTable movements={[writeOff]} withProduct showCost={false} />);

    expect(screen.queryByText(/30,00 грн/)).not.toBeInTheDocument();
    expect(screen.getAllByRole('columnheader')).toHaveLength(5);
  });
});
