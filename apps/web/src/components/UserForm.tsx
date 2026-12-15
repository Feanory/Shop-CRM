import type { CreateUserRequest, UpdateUserRequest } from '@crm/shared';
import { Button, Group, PasswordInput, SegmentedControl, Stack, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../hooks/useLanguage';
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
  const { t } = useTranslation();
  const { language } = useLanguage();
  const [saving, setSaving] = useState(false);
  const isCreate = mode === 'create';
  const rules = userFormRules(language);
  const form = useForm<UserFormValues>({
    mode: 'controlled',
    initialValues,
    validate: isCreate ? rules : { name: rules.name },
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
        <TextInput label={t('users.name')} withAsterisk data-autofocus {...form.getInputProps('name')} />
        {isCreate && <TextInput label={t('users.login')} withAsterisk {...form.getInputProps('login')} />}
        {isCreate && <PasswordInput label={t('users.password')} withAsterisk {...form.getInputProps('password')} />}
        <Stack gap={4}>
          <Text size="sm" fw={500}>
            {t('users.role')}
          </Text>
          <SegmentedControl
            fullWidth
            disabled={isSelf}
            data={[
              { value: 'SELLER', label: t('users.seller') },
              { value: 'OWNER', label: t('users.owner') },
            ]}
            {...form.getInputProps('role')}
          />
        </Stack>
        <Group justify="flex-end">
          <Button type="submit" loading={saving}>
            {isCreate ? t('users.add') : t('common.save')}
          </Button>
        </Group>
      </Stack>
    </form>
  );
};
