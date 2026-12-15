import type { UncountedAction } from '@crm/shared';
import { Alert, Button, Group, Modal, Radio, Stack, Text } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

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
  const { t } = useTranslation();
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
    <Modal opened={opened} onClose={onClose} title={t('stocktakes.postDialogTitle')}>
      <Stack>
        <Text size="sm">{t('stocktakes.postDialogText')}</Text>

        {hasUncounted && (
          <Alert variant="light" color="orange" title={t('stocktakes.uncountedProducts', { count: uncountedLines })}>
            <Radio.Group
              label={t('stocktakes.uncountedQuestion')}
              value={uncounted}
              onChange={(value) => setUncounted(value as UncountedAction)}
            >
              <Stack gap="xs" mt="xs">
                <Radio value="ZERO" label={t('stocktakes.uncountedZero')} />
                <Radio value="KEEP" label={t('stocktakes.uncountedKeep')} />
              </Stack>
            </Radio.Group>
          </Alert>
        )}

        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handlePost} loading={busy} disabled={hasUncounted && uncounted === null}>
            {t('stocktakes.postAction')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
};
