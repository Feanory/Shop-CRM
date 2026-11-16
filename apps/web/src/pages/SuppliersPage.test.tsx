import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSupplier, getSuppliers, updateSupplier } from '../api/suppliers';
import { makeSupplier } from '../test/fixtures';
import { render } from '../test/render';
import { notifyError, notifySuccess } from '../utils/notify';
import { SuppliersPage } from './SuppliersPage';

vi.mock('../api/suppliers', () => ({
  getSuppliers: vi.fn(),
  createSupplier: vi.fn(),
  updateSupplier: vi.fn(),
}));
vi.mock('../utils/notify', () => ({ notifyError: vi.fn(), notifySuccess: vi.fn() }));

const aromat = makeSupplier();

beforeEach(() => {
  vi.mocked(getSuppliers).mockReset().mockResolvedValue([aromat]);
  vi.mocked(createSupplier).mockReset().mockResolvedValue(aromat);
  vi.mocked(updateSupplier).mockReset().mockResolvedValue(aromat);
  vi.mocked(notifyError).mockReset();
  vi.mocked(notifySuccess).mockReset();
});

describe('SuppliersPage', () => {
  it('loads active suppliers and can include archived ones', async () => {
    render(<SuppliersPage />);

    expect(await screen.findByText('Аромат ТОВ')).toBeInTheDocument();
    expect(getSuppliers).toHaveBeenLastCalledWith('active');

    await userEvent.click(screen.getByLabelText('Показати архівні'));

    await vi.waitFor(() => expect(getSuppliers).toHaveBeenLastCalledWith('all'));
  });

  it('creates a supplier in a modal and reloads the list', async () => {
    render(<SuppliersPage />);
    await screen.findByText('Аромат ТОВ');

    await userEvent.click(screen.getByRole('button', { name: 'Новий постачальник' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Назва/), 'Косметик Опт');
    const callsBefore = vi.mocked(getSuppliers).mock.calls.length;
    await userEvent.click(within(dialog).getByRole('button', { name: 'Додати постачальника' }));

    expect(createSupplier).toHaveBeenCalledWith({ name: 'Косметик Опт', phone: null, email: null, note: null });
    expect(notifySuccess).toHaveBeenCalledWith('Постачальника «Косметик Опт» додано');
    await vi.waitFor(() => expect(vi.mocked(getSuppliers).mock.calls.length).toBeGreaterThan(callsBefore));
  });

  it('shows the API error when saving fails', async () => {
    const error = new Error('boom');
    vi.mocked(updateSupplier).mockRejectedValue(error);
    render(<SuppliersPage />);

    await userEvent.click(await screen.findByText('Аромат ТОВ'));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Зберегти зміни' }));

    expect(updateSupplier).toHaveBeenCalledWith(1, expect.objectContaining({ name: 'Аромат ТОВ' }));
    expect(notifyError).toHaveBeenCalledWith(error);
  });

  it('archives a supplier after confirmation', async () => {
    render(<SuppliersPage />);

    await userEvent.click(await screen.findByText('Аромат ТОВ'));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'В архів' }));

    const question = await screen.findByText(/зникне зі списку вибору/);
    expect(updateSupplier).not.toHaveBeenCalled();
    const confirmDialog = question.closest('[role="dialog"]') as HTMLElement;
    await userEvent.click(within(confirmDialog).getByRole('button', { name: 'В архів' }));

    await vi.waitFor(() => expect(updateSupplier).toHaveBeenCalledWith(1, { isActive: false }));
    expect(notifySuccess).toHaveBeenCalledWith('Постачальника перенесено в архів');
  });
});
