import type { UncountedAction } from '@crm/shared';
import { Alert, Button, Group, Modal, Radio, Stack, Text } from '@mantine/core';
import { useState } from 'react';

interface StocktakePostDialogProps {
  opened: boolean;
  /** Lines nobody counted; the user must say what to do with them. */
  uncountedLines: number;
  busy?: boolean;
  onClose: () => void;
  onPost: (uncounted: UncountedAction) => void;
}

/** Confirms posting a stocktake and asks what to do with uncounted lines. */
export const StocktakePostDialog = ({
  opened,
  uncountedLines,
  busy = false,
  onClose,
  onPost,
}: StocktakePostDialogProps) => {
  const [uncounted, setUncounted] = useState<UncountedAction | null>(null);
  const hasUncounted = uncountedLines > 0;

  const handlePost = () => {
    if (!hasUncounted) {
      onPost('KEEP');
      return;
    }
    if (uncounted) {
      onPost(uncounted);
    }
  };

  return (
    <Modal opened={opened} onClose={onClose} title="Провести ревізію?">
      <Stack>
        <Text size="sm">
          Залишки в програмі стануть такими, як ви порахували. Розбіжності запишуться в журнал руху товарів. Після
          проведення ревізію не можна змінити.
        </Text>

        {hasUncounted && (
          <Alert variant="light" color="orange" title={`Не пораховано товарів: ${uncountedLines}`}>
            <Radio.Group
              label="Що з ними зробити?"
              value={uncounted}
              onChange={(value) => setUncounted(value as UncountedAction)}
            >
              <Stack gap="xs" mt="xs">
                <Radio value="ZERO" label="Їх немає в магазині: поставити залишок 0" />
                <Radio value="KEEP" label="Я їх не рахував: залишити як є" />
              </Stack>
            </Radio.Group>
          </Alert>
        )}

        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            Скасувати
          </Button>
          <Button onClick={handlePost} loading={busy} disabled={hasUncounted && uncounted === null}>
            Провести
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
};
