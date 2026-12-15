import { Button, Group, PasswordInput, Stack } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../hooks/useLanguage';
import { userFormRules } from '../utils/userForm';

interface UserPasswordFormProps {
  /** Saves the new password. Returns true on success. */
  onSubmit: (password: string) => Promise<boolean>;
}

export const UserPasswordForm = ({ onSubmit }: UserPasswordFormProps) => {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const [saving, setSaving] = useState(false);
  const form = useForm<{ password: string }>({
    mode: 'uncontrolled',
    initialValues: { password: '' },
    validate: { password: userFormRules(language).password },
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
          label={t('users.newPassword')}
          withAsterisk
          data-autofocus
          key={form.key('password')}
          {...form.getInputProps('password')}
        />
        <Group justify="flex-end">
          <Button type="submit" loading={saving}>
            {t('common.save')}
          </Button>
        </Group>
      </Stack>
    </form>
  );
};
