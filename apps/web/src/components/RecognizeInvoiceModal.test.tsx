import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { makeSupplier } from '../test/fixtures';
import { i18n } from '../i18n';
import { render } from '../test/render';
import { RecognizeInvoiceModal } from './RecognizeInvoiceModal';

const FILES_MESSAGE = 'Up to 10 images or one PDF, 10 MB in total';
const suppliers = [
  makeSupplier({ id: 1, name: 'Bath Co', isActive: true }),
  makeSupplier({ id: 2, name: 'Old Supplier', isActive: false }),
  makeSupplier({ id: 3, name: 'Scent Ltd', isActive: true }),
];

const photo = (name = 'invoice.jpg') => new File(['x'], name, { type: 'image/jpeg' });

interface HarnessProps {
  defaultSupplierId?: number | null;
  initialBusy?: boolean;
  onSubmit?: (values: { supplierId: number; rate: string; delivery: string }, files: File[]) => void;
  onClose?: () => void;
}

/** Holds `busy` in state so tests can toggle it without unmounting the modal. */
const Harness = ({
  defaultSupplierId = null,
  initialBusy = false,
  onSubmit = vi.fn(),
  onClose = vi.fn(),
}: HarnessProps) => {
  const [busy, setBusy] = useState(initialBusy);
  return (
    <>
      <button type="button" onClick={() => setBusy((value) => !value)}>
        toggle busy
      </button>
      <RecognizeInvoiceModal
        opened
        suppliers={suppliers}
        defaultSupplierId={defaultSupplierId}
        busy={busy}
        onSubmit={onSubmit}
        onClose={onClose}
      />
    </>
  );
};

const fileInput = () => document.querySelector('input[type="file"]') as HTMLInputElement;

const fillValid = async (files: File[] = [photo()]) => {
  await userEvent.type(screen.getByLabelText(/Rate/), '41,5');
  await userEvent.upload(fileInput(), files);
};

describe('RecognizeInvoiceModal', () => {
  it('AC-3: preselects the default supplier and lists only active suppliers', async () => {
    render(<Harness defaultSupplierId={3} />);

    expect(screen.getByRole('combobox', { name: /Supplier/ })).toHaveValue('Scent Ltd');
    await userEvent.click(screen.getByRole('combobox', { name: /Supplier/ }));
    expect(screen.getByRole('option', { name: 'Bath Co' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Scent Ltd' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Old Supplier' })).not.toBeInTheDocument();
  });

  it('AC-3: leaves the supplier empty when there is no default', () => {
    render(<Harness defaultSupplierId={null} />);

    expect(screen.getByRole('combobox', { name: /Supplier/ })).toHaveValue('');
  });

  it('AC-3: the file input is multiple and accepts jpeg, png, webp, heic and pdf', () => {
    render(<Harness />);

    expect(fileInput()).toHaveAttribute('multiple');
    const accept = fileInput().getAttribute('accept') ?? '';
    for (const type of ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']) {
      expect(accept).toContain(type);
    }
  });

  it('AC-4: shows an error next to the supplier and does not submit when none is chosen', async () => {
    const onSubmit = vi.fn();
    render(<Harness onSubmit={onSubmit} />);

    await fillValid();
    await userEvent.click(screen.getByRole('button', { name: 'Recognise' }));

    expect(await screen.findByText('Choose a supplier')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it.each([
    ['empty', ''],
    ['zero', '0'],
    ['negative', '-1'],
    ['above 1000', '1001'],
    ['more than 4 decimals', '41,12345'],
  ])('AC-4: shows the rate error and does not submit when the rate is %s', async (_name, rate) => {
    const onSubmit = vi.fn();
    render(<Harness defaultSupplierId={1} onSubmit={onSubmit} />);

    if (rate) {
      await userEvent.type(screen.getByLabelText(/Rate/), rate);
    }
    await userEvent.upload(fileInput(), [photo()]);
    await userEvent.click(screen.getByRole('button', { name: 'Recognise' }));

    expect(
      await screen.findByText('Rate must be a number from 0.0001 to 1000, at most 4 decimals'),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it.each([
    ['negative', '-5'],
    ['more than 2 decimals', '2,555'],
  ])('AC-4: shows the delivery error and does not submit when delivery is %s', async (_name, delivery) => {
    const onSubmit = vi.fn();
    render(<Harness defaultSupplierId={1} onSubmit={onSubmit} />);

    await fillValid();
    await userEvent.type(screen.getByLabelText(/Delivery/), delivery);
    await userEvent.click(screen.getByRole('button', { name: 'Recognise' }));

    expect(await screen.findByText('Delivery must be a number from 0, at most 2 decimals')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('AC-4: accepts comma and dot in rate and delivery', async () => {
    const onSubmit = vi.fn();
    render(<Harness defaultSupplierId={1} onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText(/Rate/), '41.5');
    await userEvent.type(screen.getByLabelText(/Delivery/), '12,5');
    await userEvent.upload(fileInput(), [photo()]);
    await userEvent.click(screen.getByRole('button', { name: 'Recognise' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(screen.getByLabelText(/Rate/)).toHaveValue('41.5');
    expect(screen.getByLabelText(/Delivery/)).toHaveValue('12,5');
  });

  it('AC-5: shows the files error and does not submit when no files are chosen', async () => {
    const onSubmit = vi.fn();
    render(<Harness defaultSupplierId={1} onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText(/Rate/), '41,5');
    await userEvent.click(screen.getByRole('button', { name: 'Recognise' }));

    expect(await screen.findByText(FILES_MESSAGE)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('AC-5: shows the files error for an unsupported file type', async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup({ applyAccept: false });
    render(<Harness defaultSupplierId={1} onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText(/Rate/), '41,5');
    await user.upload(fileInput(), [new File(['x'], 'notes.txt', { type: 'text/plain' })]);
    await user.click(screen.getByRole('button', { name: 'Recognise' }));

    expect(await screen.findByText(FILES_MESSAGE)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('AC-5: shows the files error for more than 10 images', async () => {
    const onSubmit = vi.fn();
    render(<Harness defaultSupplierId={1} onSubmit={onSubmit} />);

    const files = Array.from({ length: 11 }, (_, index) => photo(`page-${index}.jpg`));
    await fillValid(files);
    await userEvent.click(screen.getByRole('button', { name: 'Recognise' }));

    expect(await screen.findByText(FILES_MESSAGE)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('AC-5: shows the files error for a PDF together with an image', async () => {
    const onSubmit = vi.fn();
    render(<Harness defaultSupplierId={1} onSubmit={onSubmit} />);

    await fillValid([photo(), new File(['x'], 'invoice.pdf', { type: 'application/pdf' })]);
    await userEvent.click(screen.getByRole('button', { name: 'Recognise' }));

    expect(await screen.findByText(FILES_MESSAGE)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('AC-5: shows the files error when the total size is over 10 MB', async () => {
    const onSubmit = vi.fn();
    render(<Harness defaultSupplierId={1} onSubmit={onSubmit} />);

    const big = new File([new Uint8Array(10_485_761)], 'big.jpg', { type: 'image/jpeg' });
    await fillValid([big]);
    await userEvent.click(screen.getByRole('button', { name: 'Recognise' }));

    expect(await screen.findByText(FILES_MESSAGE)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits supplierId as a number, rate and delivery as strings, and the files', async () => {
    const onSubmit = vi.fn();
    render(<Harness defaultSupplierId={3} onSubmit={onSubmit} />);

    const files = [photo('a.jpg'), photo('b.jpg')];
    await userEvent.type(screen.getByLabelText(/Rate/), '41,5');
    await userEvent.type(screen.getByLabelText(/Delivery/), '10');
    await userEvent.upload(fileInput(), files);
    await userEvent.click(screen.getByRole('button', { name: 'Recognise' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    const [values, submittedFiles] = onSubmit.mock.calls[0];
    expect(values.supplierId).toBe(3);
    expect(typeof values.rate).toBe('string');
    expect(values.rate.replace(',', '.')).toBe('41.5');
    expect(typeof values.delivery).toBe('string');
    expect(values.delivery).toBe('10');
    expect(submittedFiles).toHaveLength(2);
    expect(submittedFiles[0].name).toBe('a.jpg');
    expect(submittedFiles[1].name).toBe('b.jpg');
  });

  it('allows an empty delivery and submits it as an empty string', async () => {
    const onSubmit = vi.fn();
    render(<Harness defaultSupplierId={1} onSubmit={onSubmit} />);

    await fillValid();
    await userEvent.click(screen.getByRole('button', { name: 'Recognise' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0].delivery).toBe('');
  });

  it('AC-32: while busy the submit button is loading and the fields are disabled', () => {
    render(<Harness defaultSupplierId={1} initialBusy />);

    expect(screen.getByRole('button', { name: 'Recognise' })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: /Supplier/ })).toBeDisabled();
    expect(screen.getByLabelText(/Rate/)).toBeDisabled();
    expect(screen.getByLabelText(/Delivery/)).toBeDisabled();
    expect(screen.getByLabelText(/Invoice files/)).toBeDisabled();
  });

  it('AC-32: a busy submit button cannot submit again', async () => {
    const onSubmit = vi.fn();
    render(<Harness defaultSupplierId={1} initialBusy onSubmit={onSubmit} />);

    await userEvent.click(screen.getByRole('button', { name: 'Recognise' }));

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('keeps the chosen files and values after a failed submit', async () => {
    const onSubmit = vi.fn();
    render(<Harness defaultSupplierId={3} onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText(/Rate/), '41,5');
    await userEvent.type(screen.getByLabelText(/Delivery/), '2,5');
    await userEvent.upload(fileInput(), [photo('keep.jpg')]);
    await userEvent.click(screen.getByRole('button', { name: 'Recognise' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));

    // the page sets busy while the request runs, then clears it when the request fails
    await userEvent.click(screen.getByRole('button', { name: 'toggle busy' }));
    await userEvent.click(screen.getByRole('button', { name: 'toggle busy' }));

    expect(screen.getByRole('combobox', { name: /Supplier/ })).toHaveValue('Scent Ltd');
    expect(screen.getByLabelText(/Rate/)).toHaveValue('41,5');
    expect(screen.getByLabelText(/Delivery/)).toHaveValue('2,5');
    expect(screen.getByText('keep.jpg')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Recognise' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2));
    expect(onSubmit.mock.calls[1][1].map((file: File) => file.name)).toEqual(['keep.jpg']);
  });

  it('calls onClose from the cancel button', async () => {
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);

    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('can be closed while busy', async () => {
    const onClose = vi.fn();
    render(<Harness initialBusy onClose={onClose} />);

    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('AC-20: shows the texts in English', () => {
    render(<Harness />);

    const dialog = screen.getByRole('dialog', { name: 'Recognise invoice' });
    expect(within(dialog).getByRole('combobox', { name: /Supplier/ })).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Rate, UAH per \$/)).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Delivery, \$/)).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Invoice files/)).toBeInTheDocument();
    expect(within(dialog).getByText('Choose photos or a PDF')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Recognise' })).toBeInTheDocument();
  });

  it('AC-20: shows the texts in Ukrainian', () => {
    render(<Harness />, { language: 'uk' });

    const dialog = screen.getByRole('dialog', { name: 'Розпізнати накладну' });
    expect(within(dialog).getByRole('combobox', { name: /Постачальник/ })).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Курс, ₴ за \$/)).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Доставка, \$/)).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Файли накладної/)).toBeInTheDocument();
    expect(within(dialog).getByText('Виберіть фото або PDF')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Скасувати' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Розпізнати' })).toBeInTheDocument();
  });

  it('AC-20: shows the validation errors in Ukrainian', async () => {
    render(<Harness />, { language: 'uk' });

    await userEvent.click(screen.getByRole('button', { name: 'Розпізнати' }));

    expect(await screen.findByText('Виберіть постачальника')).toBeInTheDocument();
    expect(screen.getByText('Можна до 10 зображень або один PDF, разом до 10 МБ')).toBeInTheDocument();
    expect(
      screen.getByText('Курс має бути числом від 0,0001 до 1000, не більше 4 знаків після коми'),
    ).toBeInTheDocument();
  });

  it('AC-20: typed values survive a language switch while the labels change', async () => {
    render(<Harness defaultSupplierId={3} />);
    await userEvent.type(screen.getByLabelText(/Rate/), '41,5');
    await userEvent.type(screen.getByLabelText(/Delivery/), '2,5');
    await userEvent.upload(fileInput(), [photo('keep.jpg')]);

    await act(async () => {
      await i18n.changeLanguage('uk');
    });

    expect(screen.getByRole('dialog', { name: 'Розпізнати накладну' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Курс, ₴ за \$/)).toHaveValue('41,5');
    expect(screen.getByLabelText(/Доставка, \$/)).toHaveValue('2,5');
    expect(screen.getByRole('combobox', { name: /Постачальник/ })).toHaveValue('Scent Ltd');
    expect(screen.getByText('keep.jpg')).toBeInTheDocument();
  });
});
