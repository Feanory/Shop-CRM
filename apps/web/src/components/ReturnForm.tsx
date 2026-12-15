import type { CreateSaleReturnRequest, SaleDetail } from '@crm/shared';
import { Button, Group, NumberInput, Stack, Text, Textarea } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../hooks/useFormat';
import { useLanguage } from '../hooks/useLanguage';
import { paymentMethodLabel } from '../utils/paymentMethod';
import { returnTotalPreview } from '../utils/returnAmount';

interface ReturnFormProps {
  sale: SaleDetail;
  /** Returns true when the return was created. */
  onSubmit: (request: CreateSaleReturnRequest) => Promise<boolean>;
}

interface FormValues {
  quantities: Record<string, number | string>;
  comment: string;
}

const MAX_COMMENT_LENGTH = 500;

export const ReturnForm = ({ sale, onSubmit }: ReturnFormProps) => {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const { formatMoney } = useFormat();
  const [pending, setPending] = useState(false);

  const initialQuantities: Record<string, number | string> = {};
  for (const item of sale.items) {
    initialQuantities[item.id] = 0;
  }
  const form = useForm<FormValues>({
    initialValues: { quantities: initialQuantities, comment: '' },
  });

  const quantities: Record<number, number> = {};
  let hasQuantity = false;
  for (const item of sale.items) {
    const quantity = Number(form.values.quantities[item.id]) || 0;
    quantities[item.id] = quantity;
    if (quantity > 0) {
      hasQuantity = true;
    }
  }

  const handleReturnAll = () => {
    const all: Record<string, number | string> = {};
    for (const item of sale.items) {
      all[item.id] = item.quantity - item.returnedQuantity;
    }
    form.setFieldValue('quantities', all);
  };

  const handleSubmit = async () => {
    const items: CreateSaleReturnRequest['items'] = [];
    for (const item of sale.items) {
      if (quantities[item.id] > 0) {
        items.push({ saleItemId: item.id, quantity: quantities[item.id] });
      }
    }
    const request: CreateSaleReturnRequest = { items };
    const comment = form.values.comment.trim();
    if (comment !== '') {
      request.comment = comment;
    }
    setPending(true);
    try {
      await onSubmit(request);
    } finally {
      setPending(false);
    }
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void handleSubmit();
      }}
    >
      <Stack gap="md">
        <Group justify="flex-end">
          <Button type="button" variant="default" onClick={handleReturnAll}>
            {t('sales.returnAll')}
          </Button>
        </Group>
        {sale.items.map((item) => {
          const remaining = item.quantity - item.returnedQuantity;
          return (
            <NumberInput
              key={item.id}
              label={t('sales.itemLabel', { name: item.productName, max: remaining })}
              min={0}
              max={remaining}
              allowDecimal={false}
              allowNegative={false}
              disabled={remaining === 0}
              {...form.getInputProps(`quantities.${item.id}`)}
              onChange={(value) => {
                if (typeof value === 'number' && value > remaining) {
                  form.setFieldValue(`quantities.${item.id}`, remaining);
                  return;
                }
                form.setFieldValue(`quantities.${item.id}`, value);
              }}
            />
          );
        })}
        <Textarea
          label={t('sales.comment')}
          maxLength={MAX_COMMENT_LENGTH}
          rows={3}
          {...form.getInputProps('comment')}
        />
        <Text>{t('sales.refundMethod', { method: paymentMethodLabel(sale.paymentMethod, language) })}</Text>
        <Text fw={700}>{t('sales.refundTotal', { sum: formatMoney(returnTotalPreview(sale.items, quantities)) })}</Text>
        <Button type="submit" disabled={!hasQuantity || pending} loading={pending}>
          {t('sales.confirm')}
        </Button>
      </Stack>
    </form>
  );
};
