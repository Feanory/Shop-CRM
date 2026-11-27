import type { PaymentMethod } from '@crm/shared';
import { Button, Group, Stack, Text, TextInput } from '@mantine/core';
import { IconCash, IconCreditCard, IconPhone } from '@tabler/icons-react';
import type { CartDiscount } from '../types/cart';
import { discountAmount, isDiscountValid } from '../utils/discount';
import { formatMoney } from '../utils/money';
import { DiscountInput } from './DiscountInput';

interface CheckoutBarProps {
  phone: string;
  onPhoneChange: (phone: string) => void;
  /** Cart sum after line discounts, before the receipt discount. */
  subtotal: number;
  discount: CartDiscount;
  onDiscountChange: (discount: CartDiscount) => void;
  /** True while the cart is empty or a line discount is invalid. */
  disabled: boolean;
  /** True while a payment is being sent: shows a spinner on the buttons. */
  paying: boolean;
  onPay: (method: PaymentMethod) => void;
}

/**
 * Customer phone, discount, cart total and the payment buttons.
 * On a phone each part takes its own full-width row.
 */
export const CheckoutBar = ({
  phone,
  onPhoneChange,
  subtotal,
  discount,
  onDiscountChange,
  disabled,
  paying,
  onPay,
}: CheckoutBarProps) => {
  const discountValid = isDiscountValid(subtotal, discount);
  const discountSum = discountAmount(subtotal, discount);
  const hasDiscount = discountValid && discountSum > 0;
  const total = hasDiscount ? subtotal - discountSum : subtotal;
  const payDisabled = disabled || !discountValid;

  let discountError: string | undefined;
  if (!discountValid) {
    discountError = 'Знижка більша за суму';
  }

  return (
    <Group justify="space-between" align="center">
      <TextInput
        w={{ base: '100%', sm: 280 }}
        leftSection={<IconPhone size={18} />}
        placeholder="Телефон клієнта (необов'язково)"
        value={phone}
        onChange={(event) => onPhoneChange(event.currentTarget.value)}
      />
      <DiscountInput discount={discount} onChange={onDiscountChange} error={discountError} />
      <Stack gap={0} ml={{ sm: 'auto' }} align="flex-end">
        {hasDiscount && (
          <>
            <Text c="dimmed">Сума: {formatMoney(subtotal)}</Text>
            <Text c="red">Знижка: −{formatMoney(discountSum)}</Text>
          </>
        )}
        <Text size="xl" fw={700}>
          Разом: {formatMoney(total)}
        </Text>
      </Stack>
      <Group grow w={{ base: '100%', sm: 'auto' }}>
        <Button
          size="md"
          color="green"
          leftSection={<IconCash />}
          disabled={payDisabled}
          loading={paying}
          onClick={() => onPay('CASH')}
        >
          Готівка
        </Button>
        <Button
          size="md"
          leftSection={<IconCreditCard />}
          disabled={payDisabled}
          loading={paying}
          onClick={() => onPay('CARD')}
        >
          Картка
        </Button>
      </Group>
    </Group>
  );
};
