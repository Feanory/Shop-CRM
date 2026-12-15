import { ActionIcon, Badge, Group, Stack, Table, Text } from '@mantine/core';
import { IconMinus, IconPlus } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../hooks/useFormat';
import type { CartDiscount, CartLine } from '../types/cart';
import { isShort, lineDiscount, lineSubtotal, lineTotal } from '../utils/cart';
import { LineDiscountButton } from './LineDiscountButton';

interface CartTableProps {
  cart: CartLine[];
  onChangeQuantity: (productId: number, delta: number) => void;
  onChangeDiscount: (productId: number, discount: CartDiscount) => void;
}

export const CartTable = ({ cart, onChangeQuantity, onChangeDiscount }: CartTableProps) => {
  const { t } = useTranslation();
  const { formatMoney } = useFormat();

  if (cart.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl">
        {t('pos.cart.empty')}
      </Text>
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
              {isShort(line) && (
                <Badge color="yellow" variant="light">
                  {t('pos.cart.inStock', { stock: line.product.stock })}
                </Badge>
              )}
            </Table.Td>
            <Table.Td>{formatMoney(line.product.retailPrice)}</Table.Td>
            <Table.Td>
              <Group gap="xs" wrap="nowrap">
                <ActionIcon
                  variant="default"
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
                  aria-label={t('pos.cart.more')}
                  onClick={() => onChangeQuantity(line.product.id, 1)}
                >
                  <IconPlus size={16} />
                </ActionIcon>
              </Group>
            </Table.Td>
            <Table.Td>
              <LineDiscountButton line={line} onChange={(discount) => onChangeDiscount(line.product.id, discount)} />
            </Table.Td>
            <Table.Td ta="right">
              {lineDiscount(line) > 0 ? (
                <Stack gap={0} align="flex-end">
                  <Text size="xs" c="dimmed" td="line-through">
                    {formatMoney(lineSubtotal(line))}
                  </Text>
                  <Text>{formatMoney(lineTotal(line))}</Text>
                </Stack>
              ) : (
                formatMoney(lineTotal(line))
              )}
            </Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
};
