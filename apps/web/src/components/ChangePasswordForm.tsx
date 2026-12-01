import { Button, PasswordInput, Stack } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useState } from 'react';
import { userFormRules } from '../utils/userForm';

type ChangePasswordValues = { currentPassword: string; newPassword: string };

type ChangePasswordFormProps = {
  onSubmit: (values: ChangePasswordValues) => Promise<boolean>;
};

/** Current password, new password and its repeat. */
export const ChangePasswordForm = ({ onSubmit }: ChangePasswordFormProps) => {
  const [loading, setLoading] = useState(false);
  const form = useForm({
    initialValues: { currentPassword: '', newPassword: '', repeat: '' },
    validate: {
      newPassword: (value) => userFormRules.password(value),
      repeat: (value, values) => {
        if (value !== values.newPassword) {
          return 'Паролі не збігаються';
        }
        return null;
      },
    },
  });

  const handleSubmit = form.onSubmit(async (values) => {
    if (loading) {
      return;
    }
    setLoading(true);
    try {
      await onSubmit({ currentPassword: values.currentPassword, newPassword: values.newPassword });
    } finally {
      setLoading(false);
    }
  });

  return (
    <form onSubmit={handleSubmit}>
      <Stack>
        <PasswordInput
          label="Поточний пароль"
          autoComplete="current-password"
          {...form.getInputProps('currentPassword')}
        />
        <PasswordInput
          label="Новий пароль"
          description="щонайменше 8 символів"
          autoComplete="new-password"
          {...form.getInputProps('newPassword')}
          aria-invalid={Boolean(form.errors.newPassword)}
        />
        <PasswordInput
          label="Повторіть новий пароль"
          autoComplete="new-password"
          {...form.getInputProps('repeat')}
        />
        <Button type="submit" loading={loading}>
          Зберегти
        </Button>
      </Stack>
    </form>
  );
};
