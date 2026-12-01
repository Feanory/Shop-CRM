import type { CreateUserRequest, UpdateUserRequest } from '@crm/shared';
import { Button, Group, PasswordInput, SegmentedControl, Stack, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useState } from 'react';
import { emptyUserForm, toCreateUser, toUpdateUser, userFormRules, type UserFormValues } from '../utils/userForm';

interface UserFormProps {
  mode: 'create' | 'edit';
  /** Editing: the current values. Creating: leave empty. */
  initialValues?: UserFormValues;
  /** Editing yourself: the role cannot be changed. */
  isSelf?: boolean;
  /** Saves the user. Returns true on success. */
  onSubmit: (user: CreateUserRequest | UpdateUserRequest) => Promise<boolean>;
}

export const UserForm = ({ mode, initialValues = emptyUserForm, isSelf = false, onSubmit }: UserFormProps) => {
  const [saving, setSaving] = useState(false);
  const isCreate = mode === 'create';
  const form = useForm<UserFormValues>({
    mode: 'controlled',
    initialValues,
    validate: isCreate ? userFormRules : { name: userFormRules.name },
  });

  const handleSubmit = async (values: UserFormValues) => {
    setSaving(true);
    if (isCreate) {
      await onSubmit(toCreateUser(values));
    } else {
      await onSubmit(toUpdateUser(values));
    }
    setSaving(false);
  };

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
      <Stack>
        <TextInput label="Ім'я" withAsterisk data-autofocus {...form.getInputProps('name')} />
        {isCreate && <TextInput label="Логін" withAsterisk {...form.getInputProps('login')} />}
        {isCreate && <PasswordInput label="Пароль" withAsterisk {...form.getInputProps('password')} />}
        <Stack gap={4}>
          <Text size="sm" fw={500}>
            Роль
          </Text>
          <SegmentedControl
            fullWidth
            disabled={isSelf}
            data={[
              { value: 'SELLER', label: 'Продавець' },
              { value: 'OWNER', label: 'Власник' },
            ]}
            {...form.getInputProps('role')}
          />
        </Stack>
        <Group justify="flex-end">
          <Button type="submit" loading={saving}>
            {isCreate ? 'Додати' : 'Зберегти'}
          </Button>
        </Group>
      </Stack>
    </form>
  );
};
