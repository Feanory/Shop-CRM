import type { UserSummary } from '@crm/shared';
import { ActionIcon, Badge, Group, Menu, ScrollArea, Table, Text } from '@mantine/core';
import { IconDotsVertical } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { useIsCompact } from '../hooks/useIsCompact';
import { CompactList } from './CompactList';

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
  const { t } = useTranslation();
  const isCompact = useIsCompact();

  if (users.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl">
        {t('users.empty')}
      </Text>
    );
  }

  const actionsMenu = (user: UserSummary) => {
    const isSelf = user.id === currentUserId;
    return (
      <Menu position="bottom-end" withinPortal>
        <Menu.Target>
          <ActionIcon
            size={isCompact ? 'xl' : 'md'}
            variant="subtle"
            color="gray"
            aria-label={t('users.actions', { name: user.name })}
          >
            <IconDotsVertical size={18} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item onClick={() => onEdit(user)}>{t('users.edit')}</Menu.Item>
          <Menu.Item disabled={isSelf} onClick={() => onSetPassword(user)}>
            {t('users.newPassword')}
          </Menu.Item>
          <Menu.Item disabled={isSelf} onClick={() => onToggleActive(user)}>
            {user.isActive ? t('users.disable') : t('users.enable')}
          </Menu.Item>
          <Menu.Item color="red" disabled={isSelf} onClick={() => onDelete(user)}>
            {t('users.delete')}
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    );
  };

  if (isCompact) {
    return (
      <CompactList
        items={users.map((user) => ({
          key: user.id,
          title: user.name,
          details: `${user.login}, ${user.role === 'OWNER' ? t('users.owner') : t('users.seller')}`,
          extra: !user.isActive && <Badge color="red">{t('users.disabled')}</Badge>,
          action: actionsMenu(user),
        }))}
      />
    );
  }

  return (
    <ScrollArea type="auto">
      <Table striped highlightOnHover miw={600}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{t('users.name')}</Table.Th>
            <Table.Th>{t('users.login')}</Table.Th>
            <Table.Th>{t('users.role')}</Table.Th>
            <Table.Th />
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {users.map((user) => {
            return (
              <Table.Tr key={user.id}>
                <Table.Td>
                  <Group gap="xs" wrap="nowrap">
                    <Text fw={500}>{user.name}</Text>
                    {!user.isActive && (
                      <Badge color="red" variant="light">
                        {t('users.disabled')}
                      </Badge>
                    )}
                  </Group>
                </Table.Td>
                <Table.Td>{user.login}</Table.Td>
                <Table.Td>
                  <Badge color={user.role === 'OWNER' ? 'berry' : 'gray'} variant="light">
                    {user.role === 'OWNER' ? t('users.owner') : t('users.seller')}
                  </Badge>
                </Table.Td>
                <Table.Td w={50}>{actionsMenu(user)}</Table.Td>
              </Table.Tr>
            );
          })}
        </Table.Tbody>
      </Table>
    </ScrollArea>
  );
};
