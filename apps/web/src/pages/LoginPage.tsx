import { Alert, Center, Paper, Stack, Title } from '@mantine/core';
import type { CurrentUser } from '@crm/shared';
import { login } from '../api/auth';
import { LoginForm } from '../components/LoginForm';
import { notifyError } from '../utils/notify';

type LoginPageProps = {
  onLoggedIn: (user: CurrentUser) => void;
  expired?: boolean;
};

/** Login screen; shows an alert when the session has expired. */
export const LoginPage = ({ onLoggedIn, expired }: LoginPageProps) => {
  const handleSubmit = async (values: { login: string; password: string }) => {
    try {
      const user = await login(values);
      onLoggedIn(user);
      return true;
    } catch (error) {
      notifyError(error);
      return false;
    }
  };

  return (
    <Center mih="100vh" p="md">
      <Paper withBorder shadow="sm" p="xl" w={{ base: '100%', sm: 380 }}>
        <Stack>
          <Title order={3} ta="center">
            Магазин косметики
          </Title>
          {expired && <Alert color="yellow">Сесія закінчилась, увійдіть знову</Alert>}
          <LoginForm onSubmit={handleSubmit} />
        </Stack>
      </Paper>
    </Center>
  );
};
