import { Button, Group, SimpleGrid, Stack, Textarea, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../hooks/useLanguage';
import type { NewSupplier } from '../types/supplier';
import { emptySupplierForm, supplierFormRules, toNewSupplier, type SupplierFormValues } from '../utils/supplierForm';

interface SupplierFormProps {
  /** Saves the supplier. Returns true on success. */
  onSubmit: (supplier: NewSupplier) => Promise<boolean>;
  /** Editing: the current values. Creating: leave empty. */
  initialValues?: SupplierFormValues;
  submitLabel?: string;
}

export const SupplierForm = ({ onSubmit, initialValues = emptySupplierForm, submitLabel }: SupplierFormProps) => {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const [saving, setSaving] = useState(false);
  const form = useForm<SupplierFormValues>({
    mode: 'uncontrolled',
    initialValues,
    validate: supplierFormRules(language),
  });

  const handleSubmit = async (values: SupplierFormValues) => {
    setSaving(true);
    await onSubmit(toNewSupplier(values));
    setSaving(false);
  };

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
      <Stack>
        <TextInput
          label={t('suppliers.name')}
          withAsterisk
          data-autofocus
          key={form.key('name')}
          {...form.getInputProps('name')}
        />
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <TextInput label={t('suppliers.phone')} key={form.key('phone')} {...form.getInputProps('phone')} />
          <TextInput label={t('suppliers.email')} key={form.key('email')} {...form.getInputProps('email')} />
        </SimpleGrid>
        <Textarea
          label={t('suppliers.note')}
          placeholder={t('suppliers.notePlaceholder')}
          rows={3}
          key={form.key('note')}
          {...form.getInputProps('note')}
        />
        <Group justify="flex-end">
          <Button type="submit" loading={saving}>
            {submitLabel ?? t('suppliers.addSupplier')}
          </Button>
        </Group>
      </Stack>
    </form>
  );
};
