import { Button, Group, PasswordInput, Stack } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useState } from 'react';
import { userFormRules } from '../utils/userForm';

interface UserPasswordFormProps {
  /** Saves the new password. Returns true on success. */
  onSubmit: (password: string) => Promise<boolean>;
}

export const UserPasswordForm = ({ onSubmit }: UserPasswordFormProps) => {
  const [saving, setSaving] = useState(false);
  const form = useForm<{ password: string }>({
    mode: 'uncontrolled',
    initialValues: { password: '' },
    validate: { password: userFormRules.password },
  });

  const handleSubmit = async (values: { password: string }) => {
    setSaving(true);
    await onSubmit(values.password);
    setSaving(false);
  };

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
      <Stack>
        <PasswordInput
          label="Новий пароль"
          withAsterisk
          data-autofocus
          key={form.key('password')}
          {...form.getInputProps('password')}
        />
        <Group justify="flex-end">
          <Button type="submit" loading={saving}>
            Зберегти
          </Button>
        </Group>
      </Stack>
    </form>
  );
};
