import type { Product } from '@crm/shared';
import { Button, Group, NumberInput, Select, Stack, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useState } from 'react';
import type { StockOperation, StockOperationValues } from '../types/product';

export const WRITE_OFF_REASONS = [
  'Брак / пошкодження',
  'Закінчився термін придатності',
  'Тестер',
  'Втрата / нестача',
  'Подарунок клієнту',
  'Інше',
];

interface StockOperationFormProps {
  operation: StockOperation;
  product: Product;
  /** Returns true on success; the form is then cleared. */
  onSubmit: (values: StockOperationValues) => Promise<boolean>;
}

interface FormValues {
  quantity: number | string;
  unitCost: number | string;
  reason: string | null;
  note: string;
}

const submitLabels: Record<StockOperation, string> = {
  receipt: 'Оприбуткувати',
  writeOff: 'Списати',
  inventory: 'Зберегти залишок',
};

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

/** One form for receipt (прихід), write-off (списання) and stock count (інвентаризація). */
export const StockOperationForm = ({ operation, product, onSubmit }: StockOperationFormProps) => {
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
          return 'Вкажіть кількість';
        }
        if (isInventory && quantity < 0) {
          return 'Не може бути менше 0';
        }
        if (!isInventory && quantity <= 0) {
          return 'Має бути більше 0';
        }
        if (operation === 'writeOff' && quantity > product.stock) {
          return `На складі лише ${product.stock}`;
        }
        return null;
      },
      reason: (value) => (operation === 'writeOff' && !value ? 'Оберіть причину' : null),
    },
  });

  const handleSubmit = async (values: FormValues) => {
    let note = values.note.trim();
    if (operation === 'writeOff') {
      note = [values.reason, note].filter(Boolean).join(': ');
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
            label={isInventory ? 'Фактична кількість' : 'Кількість, шт.'}
            withAsterisk
            min={0}
            allowDecimal={false}
            data-autofocus
            {...form.getInputProps('quantity')}
          />
          {operation === 'receipt' && (
            <NumberInput
              label="Ціна закупівлі за шт., грн"
              description="Закупівельна ціна товару стане середньозваженою"
              min={0}
              decimalScale={2}
              hideControls
              {...form.getInputProps('unitCost')}
            />
          )}
          {operation === 'writeOff' && (
            <Select label="Причина" withAsterisk data={WRITE_OFF_REASONS} {...form.getInputProps('reason')} />
          )}
        </Group>
        <TextInput
          label={operation === 'receipt' ? 'Коментар (постачальник, № накладної)' : 'Коментар'}
          {...form.getInputProps('note')}
        />
        <Group justify="space-between">
          <Text c="dimmed">
            Зараз: <b>{product.stock}</b> шт. → буде: <b>{newStock}</b> шт.
          </Text>
          <Button type="submit" loading={saving} color={operation === 'writeOff' ? 'red' : undefined}>
            {submitLabels[operation]}
          </Button>
        </Group>
      </Stack>
    </form>
  );
};
