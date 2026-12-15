import { Button, PasswordInput, Stack } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { i18n } from '../i18n';

type ChangePasswordValues = { currentPassword: string; newPassword: string };

type ChangePasswordFormProps = {
  onSubmit: (values: ChangePasswordValues) => Promise<boolean>;
};

/** Current password, new password and its repeat. */
export const ChangePasswordForm = ({ onSubmit }: ChangePasswordFormProps) => {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const form = useForm({
    initialValues: { currentPassword: '', newPassword: '', repeat: '' },
    validate: {
      newPassword: (value) => {
        if (value.length < 8) {
          return i18n.t('changePassword.tooShort');
        }
        return null;
      },
      repeat: (value, values) => {
        if (value !== values.newPassword) {
          return i18n.t('changePassword.mismatch');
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
          label={t('changePassword.current')}
          autoComplete="current-password"
          {...form.getInputProps('currentPassword')}
        />
        <PasswordInput
          label={t('changePassword.new')}
          description={t('changePassword.hint')}
          autoComplete="new-password"
          {...form.getInputProps('newPassword')}
          aria-invalid={Boolean(form.errors.newPassword)}
        />
        <PasswordInput
          label={t('changePassword.repeat')}
          autoComplete="new-password"
          {...form.getInputProps('repeat')}
        />
        <Button type="submit" loading={loading}>
          {t('common.save')}
        </Button>
      </Stack>
    </form>
  );
};
