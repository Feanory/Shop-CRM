import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeSupplier } from '../test/fixtures';
import { render } from '../test/render';
import { SuppliersTable } from './SuppliersTable';

describe('SuppliersTable', () => {
  it('shows a hint when there are no suppliers', () => {
    render(<SuppliersTable suppliers={[]} onOpen={vi.fn()} />);

    expect(screen.getByText('Постачальників немає')).toBeInTheDocument();
  });

  it('lists suppliers and marks archived ones', () => {
    const suppliers = [makeSupplier(), makeSupplier({ id: 2, name: 'Старий склад', isActive: false })];
    render(<SuppliersTable suppliers={suppliers} onOpen={vi.fn()} />);

    expect(screen.getByText('Аромат ТОВ')).toBeInTheDocument();
    expect(screen.getAllByText('0501234567')).toHaveLength(2);
    expect(screen.getAllByText('архів')).toHaveLength(1);
  });

  it('opens a supplier on row click', async () => {
    const onOpen = vi.fn();
    const supplier = makeSupplier();
    render(<SuppliersTable suppliers={[supplier]} onOpen={onOpen} />);

    await userEvent.click(screen.getByText('Аромат ТОВ'));

    expect(onOpen).toHaveBeenCalledWith(supplier);
  });
});
