import { Button, FileInput, Group, Modal, Select, Stack, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useEffect } from 'react';
import type { Supplier } from '@crm/shared';
import { invoiceFormRules } from '../utils/invoiceForm';

const ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,.heic,application/pdf';

export interface RecognizeInvoiceValues {
  supplierId: number;
  rate: string;
  delivery: string;
}

interface RecognizeInvoiceModalProps {
  opened: boolean;
  suppliers: Supplier[];
  defaultSupplierId: number | null;
  /** True while the recognition request runs: fields are disabled, submit shows a spinner. */
  busy: boolean;
  onSubmit: (values: RecognizeInvoiceValues, files: File[]) => void;
  onClose: () => void;
}

interface FormValues {
  supplierId: string | null;
  rate: string;
  delivery: string;
  files: File[];
}

export const RecognizeInvoiceModal = ({
  opened,
  suppliers,
  defaultSupplierId,
  busy,
  onSubmit,
  onClose,
}: RecognizeInvoiceModalProps) => {
  const form = useForm<FormValues>({
    initialValues: {
      supplierId: defaultSupplierId === null ? null : String(defaultSupplierId),
      rate: '',
      delivery: '',
      files: [],
    },
    validate: invoiceFormRules,
  });

  const { setFieldValue } = form;
  const currentSupplierId = form.getValues().supplierId;
  useEffect(() => {
    if (currentSupplierId === null && defaultSupplierId !== null) {
      setFieldValue('supplierId', String(defaultSupplierId));
    }
  }, [defaultSupplierId, currentSupplierId, setFieldValue]);

  const supplierOptions = suppliers
    .filter((supplier) => supplier.isActive)
    .map((supplier) => ({ value: String(supplier.id), label: supplier.name }));

  const handleSubmit = (values: FormValues) => {
    onSubmit(
      { supplierId: Number(values.supplierId), rate: values.rate, delivery: values.delivery },
      values.files,
    );
  };

  return (
    <Modal opened={opened} onClose={onClose} title="Розпізнати накладну" size="lg">
      <form onSubmit={form.onSubmit(handleSubmit)}>
        <Stack>
          <Select
            label="Постачальник"
            withAsterisk
            searchable
            data={supplierOptions}
            disabled={busy}
            {...form.getInputProps('supplierId')}
          />
          <TextInput label="Курс, ₴ за $" withAsterisk disabled={busy} {...form.getInputProps('rate')} />
          <TextInput label="Доставка, $" disabled={busy} {...form.getInputProps('delivery')} />
          <FileInput
            label="Файли накладної"
            withAsterisk
            multiple
            clearable
            accept={ACCEPT}
            placeholder="Виберіть фото або PDF"
            disabled={busy}
            {...form.getInputProps('files')}
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              Скасувати
            </Button>
            <Button type="submit" loading={busy}>
              Розпізнати
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
};
