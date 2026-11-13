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
    render(<MovementsTable movements={[writeOff, { ...writeOff, id: 2, type: 'RECEIPT', quantity: 5, unitCost: null }]} />);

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
});
