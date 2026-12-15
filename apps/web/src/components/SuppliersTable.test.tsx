import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { i18n } from '../i18n';
import { makeSupplier } from '../test/fixtures';
import { render } from '../test/render';
import { SuppliersTable } from './SuppliersTable';

describe('SuppliersTable', () => {
  it('shows a hint when there are no suppliers', () => {
    render(<SuppliersTable suppliers={[]} onOpen={vi.fn()} />);

    expect(screen.getByText('No suppliers')).toBeInTheDocument();
    expect(screen.queryByText('Постачальників немає')).not.toBeInTheDocument();
  });

  it('has the columns Name, Phone, E-mail, Note', () => {
    render(<SuppliersTable suppliers={[makeSupplier()]} onOpen={vi.fn()} />);

    for (const label of ['Name', 'Phone', 'E-mail', 'Note']) {
      expect(screen.getByRole('columnheader', { name: label })).toBeInTheDocument();
    }
    expect(screen.queryByRole('columnheader', { name: 'Назва' })).not.toBeInTheDocument();
  });

  it('lists suppliers and marks archived ones', () => {
    const suppliers = [makeSupplier(), makeSupplier({ id: 2, name: 'Старий склад', isActive: false })];
    render(<SuppliersTable suppliers={suppliers} onOpen={vi.fn()} />);

    expect(screen.getByText('Аромат ТОВ')).toBeInTheDocument();
    expect(screen.getAllByText('0501234567')).toHaveLength(2);
    expect(screen.getAllByText('archived')).toHaveLength(1);
    expect(screen.queryByText('архів')).not.toBeInTheDocument();
  });

  it('opens a supplier on row click', async () => {
    const onOpen = vi.fn();
    const supplier = makeSupplier();
    render(<SuppliersTable suppliers={[supplier]} onOpen={onOpen} />);

    await userEvent.click(screen.getByText('Аромат ТОВ'));

    expect(onOpen).toHaveBeenCalledWith(supplier);
  });

  it('AC-10: with canEdit={false} a row click does not call onOpen and rows have no pointer cursor', async () => {
    const onOpen = vi.fn();
    render(<SuppliersTable suppliers={[makeSupplier()]} onOpen={onOpen} canEdit={false} />);

    await userEvent.click(screen.getByText('Аромат ТОВ'));

    expect(onOpen).not.toHaveBeenCalled();
    const row = screen.getByText('Аромат ТОВ').closest('tr') as HTMLElement;
    expect(row.style.cursor).not.toBe('pointer');
  });

  it('AC-10: with canEdit={false} the supplier data is still listed', () => {
    const suppliers = [makeSupplier(), makeSupplier({ id: 2, name: 'Старий склад', isActive: false })];
    render(<SuppliersTable suppliers={suppliers} onOpen={vi.fn()} canEdit={false} />);

    expect(screen.getByText('Аромат ТОВ')).toBeInTheDocument();
    expect(screen.getByText('Старий склад')).toBeInTheDocument();
    expect(screen.getAllByText('archived')).toHaveLength(1);
  });

  it('AC-10: with canEdit={true} a row click opens the supplier and the cursor is a pointer', async () => {
    const onOpen = vi.fn();
    const supplier = makeSupplier();
    render(<SuppliersTable suppliers={[supplier]} onOpen={onOpen} canEdit />);

    await userEvent.click(screen.getByText('Аромат ТОВ'));

    expect(onOpen).toHaveBeenCalledWith(supplier);
    const row = screen.getByText('Аромат ТОВ').closest('tr') as HTMLElement;
    expect(row.style.cursor).toBe('pointer');
  });

  it('renders in Ukrainian', () => {
    const suppliers = [makeSupplier(), makeSupplier({ id: 2, name: 'Старий склад', isActive: false })];
    render(<SuppliersTable suppliers={suppliers} onOpen={vi.fn()} />, { language: 'uk' });

    for (const label of ['Назва', 'Телефон', 'E-mail', 'Нотатка']) {
      expect(screen.getByRole('columnheader', { name: label })).toBeInTheDocument();
    }
    expect(screen.getAllByText('архів')).toHaveLength(1);
    expect(screen.queryByText('archived')).not.toBeInTheDocument();
  });

  it('says there are no suppliers in Ukrainian', () => {
    render(<SuppliersTable suppliers={[]} onOpen={vi.fn()} />, { language: 'uk' });

    expect(screen.getByText('Постачальників немає')).toBeInTheDocument();
  });

  it('follows a language switch', async () => {
    render(<SuppliersTable suppliers={[makeSupplier({ isActive: false })]} onOpen={vi.fn()} />);
    expect(screen.getByText('archived')).toBeInTheDocument();

    await act(() => i18n.changeLanguage('uk'));

    expect(screen.getByText('архів')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Телефон' })).toBeInTheDocument();
  });

  it('shows names as stored', () => {
    render(<SuppliersTable suppliers={[makeSupplier({ name: '{{x}} $t(common.cancel) <b>' })]} onOpen={vi.fn()} />);

    expect(screen.getByText('{{x}} $t(common.cancel) <b>')).toBeInTheDocument();
  });
});
