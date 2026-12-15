import { Button, FileInput, Group, Modal, Select, Stack, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import type { Supplier } from '@crm/shared';
import { useLanguage } from '../hooks/useLanguage';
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
  const { t } = useTranslation();
  const { language } = useLanguage();
  const form = useForm<FormValues>({
    initialValues: {
      supplierId: defaultSupplierId === null ? null : String(defaultSupplierId),
      rate: '',
      delivery: '',
      files: [],
    },
    validate: invoiceFormRules(language),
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
    onSubmit({ supplierId: Number(values.supplierId), rate: values.rate, delivery: values.delivery }, values.files);
  };

  return (
    <Modal opened={opened} onClose={onClose} title={t('recognition.modalTitle')} size="lg">
      <form onSubmit={form.onSubmit(handleSubmit)}>
        <Stack>
          <Select
            label={t('recognition.supplier')}
            withAsterisk
            searchable
            data={supplierOptions}
            disabled={busy}
            {...form.getInputProps('supplierId')}
          />
          <TextInput label={t('recognition.rate')} withAsterisk disabled={busy} {...form.getInputProps('rate')} />
          <TextInput label={t('recognition.delivery')} disabled={busy} {...form.getInputProps('delivery')} />
          <FileInput
            label={t('recognition.files')}
            withAsterisk
            multiple
            clearable
            accept={ACCEPT}
            placeholder={t('recognition.filesPlaceholder')}
            disabled={busy}
            {...form.getInputProps('files')}
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={busy}>
              {t('recognition.submit')}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
};
