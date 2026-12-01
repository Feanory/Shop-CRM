import type { CreateUserRequest, UpdateUserRequest, UserSummary } from '@crm/shared';
import { Button, Group, LoadingOverlay, Modal, Paper, Stack, Title } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconPlus } from '@tabler/icons-react';
import { useState } from 'react';
import { createUser, deleteUser, getUsers, setUserPassword, updateUser } from '../api/users';
import { useCurrentUser } from '../auth/CurrentUserContext';
import { UserForm } from '../components/UserForm';
import { UserPasswordForm } from '../components/UserPasswordForm';
import { UsersTable } from '../components/UsersTable';
import { useLoad } from '../hooks/useLoad';
import { confirmAction } from '../utils/confirm';
import { notifyError, notifySuccess } from '../utils/notify';
import { userToFormValues } from '../utils/userForm';

/** Users: list, create, edit, set password, enable/disable, delete. Owner only. */
export const UsersPage = () => {
  const currentUser = useCurrentUser();
  /** Bumped to reload the list after a change. */
  const [reloadKey, setReloadKey] = useState(0);
  const [createOpened, createModal] = useDisclosure(false);
  const [editing, setEditing] = useState<UserSummary | null>(null);
  const [passwordFor, setPasswordFor] = useState<UserSummary | null>(null);

  const list = useLoad(() => getUsers(), [reloadKey]);
  const reloadList = () => setReloadKey((key) => key + 1);

  const handleCreate = async (user: CreateUserRequest | UpdateUserRequest): Promise<boolean> => {
    try {
      await createUser(user as CreateUserRequest);
      notifySuccess('Користувача додано');
      createModal.close();
      reloadList();
      return true;
    } catch (error) {
      notifyError(error);
      return false;
    }
  };

  const handleEdit = async (changes: CreateUserRequest | UpdateUserRequest): Promise<boolean> => {
    if (!editing) {
      return false;
    }
    try {
      await updateUser(editing.id, changes as UpdateUserRequest);
      notifySuccess('Зміни збережено');
      setEditing(null);
      reloadList();
      return true;
    } catch (error) {
      notifyError(error);
      return false;
    }
  };

  const handleSetPassword = async (password: string): Promise<boolean> => {
    if (!passwordFor) {
      return false;
    }
    try {
      await setUserPassword(passwordFor.id, { password });
      notifySuccess('Пароль змінено');
      setPasswordFor(null);
      return true;
    } catch (error) {
      notifyError(error);
      return false;
    }
  };

  const handleToggleActive = async (user: UserSummary) => {
    const enable = !user.isActive;
    try {
      await updateUser(user.id, { isActive: enable });
      notifySuccess(enable ? 'Користувача увімкнено' : 'Користувача вимкнено');
      reloadList();
    } catch (error) {
      notifyError(error);
    }
  };

  const handleDelete = async (user: UserSummary) => {
    const confirmed = await confirmAction({
      title: 'Видалити користувача?',
      message: `Видалити користувача ${user.name}? Це не можна скасувати.`,
      confirmLabel: 'Видалити',
      danger: true,
    });
    if (!confirmed) {
      return;
    }
    try {
      await deleteUser(user.id);
      notifySuccess('Користувача видалено');
      reloadList();
    } catch (error) {
      notifyError(error);
    }
  };

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>Користувачі</Title>
        <Button leftSection={<IconPlus size={18} />} onClick={createModal.open}>
          Додати користувача
        </Button>
      </Group>

      <Paper withBorder p="md" radius="md" pos="relative" mih={160}>
        <LoadingOverlay visible={list.loading} overlayProps={{ blur: 1 }} />
        {list.data && (
          <UsersTable
            users={list.data}
            currentUserId={currentUser.id}
            onEdit={setEditing}
            onSetPassword={setPasswordFor}
            onToggleActive={handleToggleActive}
            onDelete={handleDelete}
          />
        )}
      </Paper>

      <Modal opened={createOpened} onClose={createModal.close} title="Новий користувач">
        <UserForm mode="create" onSubmit={handleCreate} />
      </Modal>

      <Modal opened={editing !== null} onClose={() => setEditing(null)} title={editing?.name}>
        {editing && (
          <UserForm
            mode="edit"
            initialValues={userToFormValues(editing)}
            isSelf={editing.id === currentUser.id}
            onSubmit={handleEdit}
          />
        )}
      </Modal>

      <Modal opened={passwordFor !== null} onClose={() => setPasswordFor(null)} title="Новий пароль">
        {passwordFor && <UserPasswordForm onSubmit={handleSetPassword} />}
      </Modal>
    </Stack>
  );
};
