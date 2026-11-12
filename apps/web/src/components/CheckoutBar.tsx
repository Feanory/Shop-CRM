import type { PaymentMethod } from '@crm/shared';
import { Button, Group, Text, TextInput } from '@mantine/core';
import { IconCash, IconCreditCard, IconPhone } from '@tabler/icons-react';
import { formatMoney } from '../utils/money';

interface CheckoutBarProps {
  phone: string;
  onPhoneChange: (phone: string) => void;
  total: number;
  /** True while the cart is empty. */
  disabled: boolean;
  /** True while a payment is being sent: shows a spinner on the buttons. */
  paying: boolean;
  onPay: (method: PaymentMethod) => void;
}

/**
 * Customer phone, cart total and the payment buttons.
 * On a phone each part takes its own full-width row.
 */
export const CheckoutBar = ({ phone, onPhoneChange, total, disabled, paying, onPay }: CheckoutBarProps) => (
  <Group justify="space-between" align="center">
    <TextInput
      w={{ base: '100%', sm: 280 }}
      leftSection={<IconPhone size={18} />}
      placeholder="Телефон клієнта (необов'язково)"
      value={phone}
      onChange={(event) => onPhoneChange(event.currentTarget.value)}
    />
    <Text size="xl" fw={700} ml={{ sm: 'auto' }}>
      Разом: {formatMoney(total)}
    </Text>
    <Group grow w={{ base: '100%', sm: 'auto' }}>
      <Button
        size="md"
        color="green"
        leftSection={<IconCash />}
        disabled={disabled}
        loading={paying}
        onClick={() => onPay('CASH')}
      >
        Готівка
      </Button>
      <Button
        size="md"
        leftSection={<IconCreditCard />}
        disabled={disabled}
        loading={paying}
        onClick={() => onPay('CARD')}
      >
        Картка
      </Button>
    </Group>
  </Group>
);
