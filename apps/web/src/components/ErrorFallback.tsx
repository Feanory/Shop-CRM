import { Button, Stack, Text, Title } from '@mantine/core';
import { useTranslation } from 'react-i18next';

type ErrorFallbackProps = {
  actionLabel: string;
  onAction: () => void;
};

/** Shown instead of a screen that crashed while rendering. */
export const ErrorFallback = ({ actionLabel, onAction }: ErrorFallbackProps) => {
  const { t } = useTranslation();

  return (
    <Stack align="center" gap="sm" p="xl">
      <Title order={3}>{t('errorFallback.title')}</Title>
      <Text c="dimmed">{t('errorFallback.text')}</Text>
      <Button onClick={onAction}>{actionLabel}</Button>
    </Stack>
  );
};
