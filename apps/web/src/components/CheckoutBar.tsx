import type { PaymentMethod } from '@crm/shared';
import { Button, Divider, SimpleGrid, Stack, Text, TextInput } from '@mantine/core';
import { DISPLAY_FONT } from '../theme';
import { IconCash, IconCreditCard, IconPhone } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../hooks/useFormat';
import type { CartDiscount } from '../types/cart';
import { discountAmount, isDiscountValid } from '../utils/discount';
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
  onClear: () => void;
  /** True while the receipt is empty: nothing to clear. */
  clearDisabled?: boolean;
}

/**
 * Customer phone, discount, cart total and the payment buttons.
 * Stacked in one column: the till shows it as a side panel next to the cart.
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
  onClear,
  clearDisabled = false,
}: CheckoutBarProps) => {
  const { t } = useTranslation();
  const { formatMoney } = useFormat();
  const discountValid = isDiscountValid(subtotal, discount);
  const discountSum = discountAmount(subtotal, discount);
  const hasDiscount = discountValid && discountSum > 0;
  const total = hasDiscount ? subtotal - discountSum : subtotal;
  const payDisabled = disabled || !discountValid;

  let discountError: string | undefined;
  if (!discountValid) {
    discountError = t('pos.checkout.discountTooBig');
  }

  return (
    <Stack gap="md">
      <TextInput
        leftSection={<IconPhone size={18} />}
        placeholder={t('pos.checkout.phone')}
        value={phone}
        onChange={(event) => onPhoneChange(event.currentTarget.value)}
      />
      <DiscountInput discount={discount} onChange={onDiscountChange} error={discountError} />
      <Divider />
      <Stack gap={4}>
        {hasDiscount && (
          <>
            <Text c="dimmed">{t('pos.checkout.subtotal', { sum: formatMoney(subtotal) })}</Text>
            <Text c="red.8">{t('pos.checkout.discount', { sum: formatMoney(discountSum) })}</Text>
          </>
        )}
        <Text
          ff={DISPLAY_FONT}
          fz={22}
          fw={600}
          lh={1.3}
          style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}
        >
          {t('pos.checkout.total', { sum: formatMoney(total) })}
        </Text>
      </Stack>
      <SimpleGrid cols={2} spacing="sm">
        <Button
          size="lg"
          color="sage"
          leftSection={<IconCash />}
          disabled={payDisabled}
          loading={paying}
          onClick={() => onPay('CASH')}
        >
          {t('paymentMethod.CASH')}
        </Button>
        <Button
          size="lg"
          leftSection={<IconCreditCard />}
          disabled={payDisabled}
          loading={paying}
          onClick={() => onPay('CARD')}
        >
          {t('paymentMethod.CARD')}
        </Button>
      </SimpleGrid>
      <Button variant="subtle" color="gray" disabled={paying || clearDisabled} onClick={onClear}>
        {t('pos.clear.button')}
      </Button>
    </Stack>
  );
};
