import { Button, Group, SimpleGrid, Stack, Textarea, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useState } from 'react';
import type { NewSupplier } from '../types/supplier';
import { emptySupplierForm, supplierFormRules, toNewSupplier, type SupplierFormValues } from '../utils/supplierForm';

interface SupplierFormProps {
  /** Saves the supplier. Returns true on success. */
  onSubmit: (supplier: NewSupplier) => Promise<boolean>;
  /** Editing: the current values. Creating: leave empty. */
  initialValues?: SupplierFormValues;
  submitLabel?: string;
}

export const SupplierForm = ({
  onSubmit,
  initialValues = emptySupplierForm,
  submitLabel = 'Додати постачальника',
}: SupplierFormProps) => {
  const [saving, setSaving] = useState(false);
  const form = useForm<SupplierFormValues>({
    mode: 'uncontrolled',
    initialValues,
    validate: supplierFormRules,
  });

  const handleSubmit = async (values: SupplierFormValues) => {
    setSaving(true);
    await onSubmit(toNewSupplier(values));
    setSaving(false);
  };

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
      <Stack>
        <TextInput label="Назва" withAsterisk data-autofocus key={form.key('name')} {...form.getInputProps('name')} />
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <TextInput label="Телефон" key={form.key('phone')} {...form.getInputProps('phone')} />
          <TextInput label="E-mail" key={form.key('email')} {...form.getInputProps('email')} />
        </SimpleGrid>
        <Textarea
          label="Нотатка"
          placeholder="Умови доставки, контактна особа…"
          rows={3}
          key={form.key('note')}
          {...form.getInputProps('note')}
        />
        <Group justify="flex-end">
          <Button type="submit" loading={saving}>
            {submitLabel}
          </Button>
        </Group>
      </Stack>
    </form>
  );
};
