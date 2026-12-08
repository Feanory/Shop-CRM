import { Button, Stack, Text, Title } from '@mantine/core';

type ErrorFallbackProps = {
  actionLabel: string;
  onAction: () => void;
};

/** Shown instead of a screen that crashed while rendering. */
export const ErrorFallback = ({ actionLabel, onAction }: ErrorFallbackProps) => (
  <Stack align="center" gap="sm" p="xl">
    <Title order={3}>Щось пішло не так</Title>
    <Text c="dimmed">Ми вже знаємо про це.</Text>
    <Button onClick={onAction}>{actionLabel}</Button>
  </Stack>
);
