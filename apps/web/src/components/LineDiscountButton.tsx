import { ActionIcon, Group, Popover, Text } from '@mantine/core';
import { IconDiscount } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../hooks/useFormat';
import { useIsCompact } from '../hooks/useIsCompact';
import type { CartDiscount, CartLine } from '../types/cart';
import { isLineDiscountValid } from '../utils/cart';
import { DiscountInput } from './DiscountInput';

const NO_DISCOUNT: CartDiscount = { mode: 'percent', value: 0 };

interface LineDiscountButtonProps {
  line: CartLine;
  /** Surcharge of the receipt's channel, in percent. */
  surchargePercent: number;
  onChange: (discount: CartDiscount) => void;
}

/** The discount button of one line; opens a popover with the discount input. */
export const LineDiscountButton = ({ line, surchargePercent, onChange }: LineDiscountButtonProps) => {
  const { t } = useTranslation();
  const { formatDiscount } = useFormat();
  const isCompact = useIsCompact();
  const discount = line.discount ?? NO_DISCOUNT;
  const valid = isLineDiscountValid(line, surchargePercent);
  const hasDiscount = discount.value > 0;

  let error: string | undefined;
  if (!valid) {
    error = t('pos.checkout.discountTooBig');
  }

  return (
    <Group gap="xs" wrap="nowrap">
      <Popover position="bottom-start" withArrow shadow="md" trapFocus>
        <Popover.Target>
          <ActionIcon
            size={isCompact ? 44 : 'md'}
            variant={hasDiscount ? 'light' : 'default'}
            color={valid ? undefined : 'red'}
            aria-label={t('pos.discount.onProduct', { name: line.product.name })}
          >
            <IconDiscount size={16} />
          </ActionIcon>
        </Popover.Target>
        <Popover.Dropdown>
          <DiscountInput discount={discount} onChange={onChange} error={error} label={t('pos.discount.onTheProduct')} />
        </Popover.Dropdown>
      </Popover>
      {hasDiscount && (
        <Text size="sm" c="red">
          −{formatDiscount(discount)}
        </Text>
      )}
    </Group>
  );
};
