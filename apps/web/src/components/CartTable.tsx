import { ActionIcon, Badge, Box, Divider, Group, Stack, Table, Text } from '@mantine/core';
import { IconMinus, IconPlus } from '@tabler/icons-react';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../hooks/useFormat';
import { useIsCompact } from '../hooks/useIsCompact';
import type { CartDiscount, CartLine } from '../types/cart';
import { isShort, lineDiscount, lineSubtotal, lineTotal } from '../utils/cart';
import { LinePriceButton } from './LinePriceButton';
import { LineDiscountButton } from './LineDiscountButton';

interface CartTableProps {
  cart: CartLine[];
  /** Surcharge of the receipt's channel, in percent; 0 for Instagram. */
  surchargePercent: number;
  onChangeQuantity: (productId: number, delta: number) => void;
  onChangePrice: (productId: number, unitPrice: number | undefined) => void;
  onChangeDiscount: (productId: number, discount: CartDiscount) => void;
}

/** Lines of the current receipt: a table, or one block per product with large buttons on small screens. */
export const CartTable = ({
  cart,
  surchargePercent,
  onChangeQuantity,
  onChangePrice,
  onChangeDiscount,
}: CartTableProps) => {
  const { t } = useTranslation();
  const { formatMoney } = useFormat();
  const isCompact = useIsCompact();

  if (cart.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl">
        {t('pos.cart.empty')}
      </Text>
    );
  }

  const shortBadge = (line: CartLine) =>
    isShort(line) && (
      <Badge color="yellow" variant="light">
        {t('pos.cart.inStock', { stock: line.product.stock })}
      </Badge>
    );

  const stepper = (line: CartLine) => (
    <Group gap="xs" wrap="nowrap">
      <ActionIcon
        variant="default"
        size={isCompact ? 44 : 'md'}
        aria-label={t('pos.cart.less')}
        onClick={() => onChangeQuantity(line.product.id, -1)}
      >
        <IconMinus size={16} />
      </ActionIcon>
      <Text w={24} ta="center">
        {line.quantity}
      </Text>
      <ActionIcon
        variant="default"
        size={isCompact ? 44 : 'md'}
        aria-label={t('pos.cart.more')}
        onClick={() => onChangeQuantity(line.product.id, 1)}
      >
        <IconPlus size={16} />
      </ActionIcon>
    </Group>
  );

  const price = (line: CartLine) => (
    <LinePriceButton
      line={line}
      surchargePercent={surchargePercent}
      onChange={(unitPrice) => onChangePrice(line.product.id, unitPrice)}
    />
  );

  const discount = (line: CartLine) => (
    <LineDiscountButton
      line={line}
      surchargePercent={surchargePercent}
      onChange={(lineDiscount) => onChangeDiscount(line.product.id, lineDiscount)}
    />
  );

  const amount = (line: CartLine) =>
    lineDiscount(line, surchargePercent) > 0 ? (
      <Stack gap={0} align="flex-end">
        <Text size="xs" c="dimmed" td="line-through">
          {formatMoney(lineSubtotal(line, surchargePercent))}
        </Text>
        <Text>{formatMoney(lineTotal(line, surchargePercent))}</Text>
      </Stack>
    ) : (
      formatMoney(lineTotal(line, surchargePercent))
    );

  if (isCompact) {
    return (
      <Stack gap="sm">
        {cart.map((line, index) => (
          <Fragment key={line.product.id}>
            {index > 0 && <Divider />}
            <Stack gap="xs">
              <Group justify="space-between" align="flex-start" wrap="nowrap" gap="md">
                <Box miw={0}>
                  <Text fw={500} lh={1.35} style={{ overflowWrap: 'anywhere' }}>
                    {line.product.name}
                  </Text>
                  {price(line)}
                  {shortBadge(line)}
                </Box>
                <Text component="div" fw={600} lh={1.35} ta="right" style={{ whiteSpace: 'nowrap' }}>
                  {amount(line)}
                </Text>
              </Group>
              <Group justify="space-between" wrap="nowrap">
                {stepper(line)}
                {discount(line)}
              </Group>
            </Stack>
          </Fragment>
        ))}
      </Stack>
    );
  }

  return (
    <Table striped verticalSpacing="sm">
      <Table.Thead>
        <Table.Tr>
          <Table.Th>{t('pos.cart.product')}</Table.Th>
          <Table.Th>{t('pos.cart.price')}</Table.Th>
          <Table.Th>{t('pos.cart.quantity')}</Table.Th>
          <Table.Th>{t('pos.cart.discount')}</Table.Th>
          <Table.Th ta="right">{t('pos.cart.total')}</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {cart.map((line) => (
          <Table.Tr key={line.product.id}>
            <Table.Td>
              <Text>{line.product.name}</Text>
              {shortBadge(line)}
            </Table.Td>
            <Table.Td>{price(line)}</Table.Td>
            <Table.Td>{stepper(line)}</Table.Td>
            <Table.Td>{discount(line)}</Table.Td>
            <Table.Td ta="right">{amount(line)}</Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
};
