import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { i18n } from '../i18n';
import { makeSupplier } from '../test/fixtures';
import { render } from '../test/render';
import { supplierToFormValues } from '../utils/supplierForm';
import { SupplierForm } from './SupplierForm';

describe('SupplierForm', () => {
  it('submits a new supplier with empty fields as null', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<SupplierForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText(/Name/), 'Аромат ТОВ');
    await userEvent.type(screen.getByLabelText('Phone'), '0501234567');
    await userEvent.click(screen.getByRole('button', { name: 'Add supplier' }));

    expect(onSubmit).toHaveBeenCalledWith({ name: 'Аромат ТОВ', phone: '0501234567', email: null, note: null });
  });

  it('has the fields Name, Phone, E-mail, Note with a note placeholder', () => {
    render(<SupplierForm onSubmit={vi.fn()} />);

    expect(screen.getByLabelText(/Name/)).toBeInTheDocument();
    expect(screen.getByLabelText('Phone')).toBeInTheDocument();
    expect(screen.getByLabelText('E-mail')).toBeInTheDocument();
    expect(screen.getByLabelText('Note')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Delivery terms, contact person…')).toBeInTheDocument();
  });

  it('shows validation errors instead of submitting', async () => {
    const onSubmit = vi.fn();
    render(<SupplierForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('E-mail'), 'office');
    await userEvent.click(screen.getByRole('button', { name: 'Add supplier' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Enter a name')).toBeInTheDocument();
    expect(screen.getByText('Check the e-mail')).toBeInTheDocument();
  });

  it('edits an existing supplier', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(
      <SupplierForm onSubmit={onSubmit} initialValues={supplierToFormValues(makeSupplier())} submitLabel="Save" />,
    );

    await userEvent.type(screen.getByLabelText('Note'), 'Доставка по вівторках');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Аромат ТОВ', note: 'Доставка по вівторках' }),
    );
  });

  it('renders in Ukrainian', () => {
    render(<SupplierForm onSubmit={vi.fn()} />, { language: 'uk' });

    expect(screen.getByLabelText(/Назва/)).toBeInTheDocument();
    expect(screen.getByLabelText('Телефон')).toBeInTheDocument();
    expect(screen.getByLabelText('E-mail')).toBeInTheDocument();
    expect(screen.getByLabelText('Нотатка')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Умови доставки, контактна особа…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Додати постачальника' })).toBeInTheDocument();
  });

  it('shows the validation errors in Ukrainian', async () => {
    render(<SupplierForm onSubmit={vi.fn()} />, { language: 'uk' });

    await userEvent.type(screen.getByLabelText('E-mail'), 'office');
    await userEvent.click(screen.getByRole('button', { name: 'Додати постачальника' }));

    expect(screen.getByText('Вкажіть назву')).toBeInTheDocument();
    expect(screen.getByText('Перевірте e-mail')).toBeInTheDocument();
  });

  it('keeps typed values when the language is switched', async () => {
    render(<SupplierForm onSubmit={vi.fn()} />);
    await userEvent.type(screen.getByLabelText(/Name/), 'Косметик Опт');
    await userEvent.type(screen.getByLabelText('Phone'), '0671112233');
    await userEvent.type(screen.getByLabelText('Note'), 'Лише по вівторках');

    await act(() => i18n.changeLanguage('uk'));

    expect(screen.getByLabelText(/Назва/)).toHaveValue('Косметик Опт');
    expect(screen.getByLabelText('Телефон')).toHaveValue('0671112233');
    expect(screen.getByLabelText('Нотатка')).toHaveValue('Лише по вівторках');
    expect(screen.getByRole('button', { name: 'Додати постачальника' })).toBeInTheDocument();
  });
});
