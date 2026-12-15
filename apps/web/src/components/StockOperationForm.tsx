import type { Product } from '@crm/shared';
import { WRITE_OFF_REASONS, writeOffNote, type WriteOffReason } from '@crm/shared/system-notes';
import { Button, Group, NumberInput, Select, Stack, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import type { StockOperation, StockOperationValues } from '../types/product';

const reasonKeys = Object.keys(WRITE_OFF_REASONS) as WriteOffReason[];

interface StockOperationFormProps {
  operation: StockOperation;
  product: Product;
  /** Returns true on success; the form is then cleared. */
  onSubmit: (values: StockOperationValues) => Promise<boolean>;
}

interface FormValues {
  quantity: number | string;
  unitCost: number | string;
  reason: WriteOffReason | null;
  note: string;
}

/** New stock after the operation, for the live hint under the form. */
const stockAfter = (operation: StockOperation, stock: number, quantity: number): number => {
  if (operation === 'receipt') {
    return stock + quantity;
  }
  if (operation === 'writeOff') {
    return stock - quantity;
  }
  return quantity;
};

/** One form for receipt, write-off and stock count. */
export const StockOperationForm = ({ operation, product, onSubmit }: StockOperationFormProps) => {
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);
  const isInventory = operation === 'inventory';
  const form = useForm<FormValues>({
    initialValues: {
      quantity: isInventory ? product.stock : '',
      unitCost: Number(product.purchasePrice),
      reason: null,
      note: '',
    },
    validate: {
      quantity: (value) => {
        const quantity = Number(value);
        if (value === '' || !Number.isInteger(quantity)) {
          return t('stockOperation.enterQuantity');
        }
        if (isInventory && quantity < 0) {
          return t('stockOperation.notNegative');
        }
        if (!isInventory && quantity <= 0) {
          return t('stockOperation.moreThanZero');
        }
        if (operation === 'writeOff' && quantity > product.stock) {
          return t('stockOperation.onlyInStock', { stock: product.stock });
        }
        return null;
      },
      reason: (value) => (operation === 'writeOff' && !value ? t('stockOperation.chooseReason') : null),
    },
  });

  const submitLabels: Record<StockOperation, string> = {
    receipt: t('stockOperation.receive'),
    writeOff: t('stockOperation.writeOff'),
    inventory: t('stockOperation.inventory'),
  };
  const reasonOptions = reasonKeys.map((key) => ({ value: key, label: t(`systemNotes.reasons.${key}`) }));

  const handleSubmit = async (values: FormValues) => {
    let note = values.note.trim();
    if (operation === 'writeOff' && values.reason !== null) {
      note = writeOffNote(values.reason, note);
    }
    const result: StockOperationValues = { quantity: Number(values.quantity), note };
    if (operation === 'receipt' && values.unitCost !== '') {
      result.unitCost = Number(values.unitCost);
    }

    setSaving(true);
    const saved = await onSubmit(result);
    setSaving(false);
    if (saved) {
      form.reset();
    }
  };

  const quantity = Number(form.values.quantity) || 0;
  const newStock = stockAfter(operation, product.stock, quantity);

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
      <Stack>
        <Group grow align="flex-start">
          <NumberInput
            label={isInventory ? t('stockOperation.countedQuantity') : t('stockOperation.quantity')}
            withAsterisk
            min={0}
            allowDecimal={false}
            data-autofocus
            {...form.getInputProps('quantity')}
          />
          {operation === 'receipt' && (
            <NumberInput
              label={t('stockOperation.purchasePrice')}
              description={t('stockOperation.purchasePriceHint')}
              min={0}
              decimalScale={2}
              hideControls
              {...form.getInputProps('unitCost')}
            />
          )}
          {operation === 'writeOff' && (
            <Select
              label={t('stockOperation.reason')}
              withAsterisk
              data={reasonOptions}
              {...form.getInputProps('reason')}
            />
          )}
        </Group>
        <TextInput
          label={operation === 'receipt' ? t('stockOperation.receiptComment') : t('stockOperation.comment')}
          {...form.getInputProps('note')}
        />
        <Group justify="space-between">
          <Text c="dimmed">
            <Trans
              i18nKey="stockOperation.hint"
              values={{ stock: product.stock, after: newStock }}
              components={{ b: <b /> }}
            />
          </Text>
          <Button type="submit" loading={saving} color={operation === 'writeOff' ? 'red' : undefined}>
            {submitLabels[operation]}
          </Button>
        </Group>
      </Stack>
    </form>
  );
};
