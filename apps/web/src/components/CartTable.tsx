import { ActionIcon, Group, Table, Text } from '@mantine/core';
import { IconMinus, IconPlus } from '@tabler/icons-react';
import type { CartLine } from '../types/cart';
import { lineTotal } from '../utils/cart';
import { formatMoney } from '../utils/money';

interface CartTableProps {
  cart: CartLine[];
  onChangeQuantity: (productId: number, delta: number) => void;
}

export const CartTable = ({ cart, onChangeQuantity }: CartTableProps) => {
  if (cart.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl">
        Кошик порожній. Відскануйте товар.
      </Text>
    );
  }

  return (
    <Table striped verticalSpacing="sm">
      <Table.Thead>
        <Table.Tr>
          <Table.Th>Товар</Table.Th>
          <Table.Th>Ціна</Table.Th>
          <Table.Th>К-сть</Table.Th>
          <Table.Th ta="right">Сума</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {cart.map((line) => (
          <Table.Tr key={line.product.id}>
            <Table.Td>{line.product.name}</Table.Td>
            <Table.Td>{formatMoney(line.product.retailPrice)}</Table.Td>
            <Table.Td>
              <Group gap="xs" wrap="nowrap">
                <ActionIcon
                  variant="default"
                  aria-label="Менше"
                  onClick={() => onChangeQuantity(line.product.id, -1)}
                >
                  <IconMinus size={16} />
                </ActionIcon>
                <Text w={24} ta="center">
                  {line.quantity}
                </Text>
                <ActionIcon variant="default" aria-label="Більше" onClick={() => onChangeQuantity(line.product.id, 1)}>
                  <IconPlus size={16} />
                </ActionIcon>
              </Group>
            </Table.Td>
            <Table.Td ta="right">{formatMoney(lineTotal(line))}</Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
};
