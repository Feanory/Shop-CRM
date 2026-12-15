import { Group, NumberInput, SegmentedControl } from '@mantine/core';
import { IconDiscount } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import type { CartDiscount, DiscountMode } from '../types/cart';

interface DiscountInputProps {
  discount: CartDiscount;
  onChange: (discount: CartDiscount) => void;
  /** Validation message shown under the input. */
  error?: string;
  /** Accessible name and placeholder of the input. */
  label?: string;
}

/** A discount value with a percent / hryvnias switch. */
export const DiscountInput = ({ discount, onChange, error, label }: DiscountInputProps) => {
  const { t } = useTranslation();
  const modes = [
    { label: '%', value: 'percent' },
    { label: t('pos.discount.amountMode'), value: 'amount' },
  ];
  const shownLabel = label ?? t('pos.discount.label');

  const handleModeChange = (mode: string) => {
    onChange({ mode: mode as DiscountMode, value: discount.value });
  };

  const handleValueChange = (value: number | string) => {
    if (typeof value === 'number') {
      onChange({ mode: discount.mode, value });
    } else {
      onChange({ mode: discount.mode, value: 0 });
    }
  };

  let value: number | string = discount.value;
  if (discount.value === 0) {
    value = '';
  }

  return (
    <Group gap="xs" wrap="nowrap" align="flex-start" w={{ base: '100%', sm: 'auto' }}>
      <SegmentedControl
        aria-label={t('pos.discount.type')}
        data={modes}
        value={discount.mode}
        onChange={handleModeChange}
      />
      <NumberInput
        flex={1}
        w={{ sm: 140 }}
        aria-label={shownLabel}
        placeholder={shownLabel}
        leftSection={<IconDiscount size={18} />}
        min={0}
        max={discount.mode === 'percent' ? 100 : undefined}
        decimalScale={2}
        allowNegative={false}
        value={value}
        onChange={handleValueChange}
        error={error}
      />
    </Group>
  );
};
