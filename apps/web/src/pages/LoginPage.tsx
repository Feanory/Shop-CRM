import { Alert, Box, Center, Group, Paper, Stack, Title } from '@mantine/core';
import type { CurrentUser } from '@crm/shared';
import { useTranslation } from 'react-i18next';
import { login } from '../api/auth';
import { LanguageSwitch } from '../components/LanguageSwitch';
import { LoginForm } from '../components/LoginForm';
import { useLanguage } from '../hooks/useLanguage';
import { PAGE_BACKGROUND } from '../theme';
import { notifyError } from '../utils/notify';

type LoginPageProps = {
  onLoggedIn: (user: CurrentUser) => void;
  expired?: boolean;
};

/** Login screen; shows an alert when the session has expired. */
export const LoginPage = ({ onLoggedIn, expired }: LoginPageProps) => {
  const { t } = useTranslation();
  const { language, changeLanguage } = useLanguage();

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
    <Center mih="100dvh" p="md" bg={PAGE_BACKGROUND}>
      <Box w={{ base: '100%', sm: 380 }}>
        <Group justify="flex-end" mb="xs">
          <LanguageSwitch value={language} onChange={changeLanguage} />
        </Group>
        <Paper withBorder p={{ base: 'lg', sm: 'xl' }}>
          <Stack>
            <Title order={3} ta="center">
              {t('app.title')}
            </Title>
            {expired && <Alert color="yellow">{t('login.expired')}</Alert>}
            <LoginForm onSubmit={handleSubmit} />
          </Stack>
        </Paper>
      </Box>
    </Center>
  );
};
