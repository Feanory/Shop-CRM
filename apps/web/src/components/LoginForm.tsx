import { Button, PasswordInput, Stack, TextInput } from '@mantine/core';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

type LoginFormProps = {
  onSubmit: (values: { login: string; password: string }) => Promise<boolean>;
};

/** Login and password fields. Clears the password when the submit is rejected. */
export const LoginForm = ({ onSubmit }: LoginFormProps) => {
  const { t } = useTranslation();
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading) {
      return;
    }
    setLoading(true);
    const ok = await onSubmit({ login, password });
    setLoading(false);
    if (!ok) {
      setPassword('');
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <Stack>
        <TextInput
          label={t('login.login')}
          autoComplete="username"
          value={login}
          onChange={(event) => setLogin(event.currentTarget.value)}
        />
        <PasswordInput
          label={t('login.password')}
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.currentTarget.value)}
        />
        <Button type="submit" loading={loading}>
          {t('login.submit')}
        </Button>
      </Stack>
    </form>
  );
};
