import type { UserSummary } from '@crm/shared';
import { ActionIcon, Badge, Group, Menu, ScrollArea, Table, Text } from '@mantine/core';
import { IconDotsVertical } from '@tabler/icons-react';

interface UsersTableProps {
  users: UserSummary[];
  currentUserId: number;
  onEdit: (user: UserSummary) => void;
  onSetPassword: (user: UserSummary) => void;
  onToggleActive: (user: UserSummary) => void;
  onDelete: (user: UserSummary) => void;
}

/** User list with a per-row actions menu. Your own row cannot be disabled, deleted or get a new password here. */
export const UsersTable = ({
  users,
  currentUserId,
  onEdit,
  onSetPassword,
  onToggleActive,
  onDelete,
}: UsersTableProps) => {
  if (users.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl">
        Користувачів немає
      </Text>
    );
  }

  return (
    <ScrollArea type="auto">
      <Table striped highlightOnHover miw={600}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Ім'я</Table.Th>
            <Table.Th>Логін</Table.Th>
            <Table.Th>Роль</Table.Th>
            <Table.Th />
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {users.map((user) => {
            const isSelf = user.id === currentUserId;
            return (
              <Table.Tr key={user.id}>
                <Table.Td>
                  <Group gap="xs" wrap="nowrap">
                    <Text fw={500}>{user.name}</Text>
                    {!user.isActive && (
                      <Badge color="red" variant="light">
                        Вимкнений
                      </Badge>
                    )}
                  </Group>
                </Table.Td>
                <Table.Td>{user.login}</Table.Td>
                <Table.Td>
                  <Badge color={user.role === 'OWNER' ? 'grape' : 'gray'} variant="light">
                    {user.role === 'OWNER' ? 'Власник' : 'Продавець'}
                  </Badge>
                </Table.Td>
                <Table.Td w={50}>
                  <Menu position="bottom-end" withinPortal>
                    <Menu.Target>
                      <ActionIcon variant="subtle" color="gray" aria-label={`Дії: ${user.name}`}>
                        <IconDotsVertical size={18} />
                      </ActionIcon>
                    </Menu.Target>
                    <Menu.Dropdown>
                      <Menu.Item onClick={() => onEdit(user)}>Редагувати</Menu.Item>
                      <Menu.Item disabled={isSelf} onClick={() => onSetPassword(user)}>
                        Новий пароль
                      </Menu.Item>
                      <Menu.Item disabled={isSelf} onClick={() => onToggleActive(user)}>
                        {user.isActive ? 'Вимкнути' : 'Увімкнути'}
                      </Menu.Item>
                      <Menu.Item color="red" disabled={isSelf} onClick={() => onDelete(user)}>
                        Видалити
                      </Menu.Item>
                    </Menu.Dropdown>
                  </Menu>
                </Table.Td>
              </Table.Tr>
            );
          })}
        </Table.Tbody>
      </Table>
    </ScrollArea>
  );
};
