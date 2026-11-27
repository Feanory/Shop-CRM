import { ActionIcon, Group, Popover, Text } from '@mantine/core';
import { IconDiscount } from '@tabler/icons-react';
import type { CartDiscount, CartLine } from '../types/cart';
import { isLineDiscountValid } from '../utils/cart';
import { formatDiscount } from '../utils/discount';
import { DiscountInput } from './DiscountInput';

const NO_DISCOUNT: CartDiscount = { mode: 'percent', value: 0 };

interface LineDiscountButtonProps {
  line: CartLine;
  onChange: (discount: CartDiscount) => void;
}

/** The discount button of one line; opens a popover with the discount input. */
export const LineDiscountButton = ({ line, onChange }: LineDiscountButtonProps) => {
  const discount = line.discount ?? NO_DISCOUNT;
  const valid = isLineDiscountValid(line);
  const hasDiscount = discount.value > 0;

  let error: string | undefined;
  if (!valid) {
    error = 'Знижка більша за суму';
  }

  return (
    <Group gap="xs" wrap="nowrap">
      <Popover position="bottom-start" withArrow shadow="md" trapFocus>
        <Popover.Target>
          <ActionIcon
            variant={hasDiscount ? 'light' : 'default'}
            color={valid ? undefined : 'red'}
            aria-label={`Знижка на ${line.product.name}`}
          >
            <IconDiscount size={16} />
          </ActionIcon>
        </Popover.Target>
        <Popover.Dropdown>
          <DiscountInput discount={discount} onChange={onChange} error={error} label="Знижка на товар" />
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
