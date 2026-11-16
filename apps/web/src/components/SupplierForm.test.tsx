import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeSupplier } from '../test/fixtures';
import { render } from '../test/render';
import { supplierToFormValues } from '../utils/supplierForm';
import { SupplierForm } from './SupplierForm';

describe('SupplierForm', () => {
  it('submits a new supplier with empty fields as null', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<SupplierForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText(/Назва/), 'Аромат ТОВ');
    await userEvent.type(screen.getByLabelText('Телефон'), '0501234567');
    await userEvent.click(screen.getByRole('button', { name: 'Додати постачальника' }));

    expect(onSubmit).toHaveBeenCalledWith({ name: 'Аромат ТОВ', phone: '0501234567', email: null, note: null });
  });

  it('shows validation errors instead of submitting', async () => {
    const onSubmit = vi.fn();
    render(<SupplierForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('E-mail'), 'office');
    await userEvent.click(screen.getByRole('button', { name: 'Додати постачальника' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Вкажіть назву')).toBeInTheDocument();
    expect(screen.getByText('Перевірте e-mail')).toBeInTheDocument();
  });

  it('edits an existing supplier', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(
      <SupplierForm
        onSubmit={onSubmit}
        initialValues={supplierToFormValues(makeSupplier())}
        submitLabel="Зберегти"
      />,
    );

    await userEvent.type(screen.getByLabelText('Нотатка'), 'Доставка по вівторках');
    await userEvent.click(screen.getByRole('button', { name: 'Зберегти' }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Аромат ТОВ', note: 'Доставка по вівторках' }),
    );
  });
});
