import { Button, Group, Stack, Textarea } from '@mantine/core';
import { IconRefresh, IconSend } from '@tabler/icons-react';
import type { KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';

export type ReadyQuestionId = 'order' | 'slow' | 'week';

const READY_IDS: ReadyQuestionId[] = ['order', 'slow', 'week'];

interface QuestionFormProps {
  text: string;
  busy: boolean;
  onTextChange: (text: string) => void;
  onAsk: () => void;
  onReady: (id: ReadyQuestionId) => void;
  onReset: () => void;
}

/** Question box with ready-made questions; Enter asks, Shift+Enter adds a line. */
export const QuestionForm = ({ text, busy, onTextChange, onAsk, onReady, onReset }: QuestionFormProps) => {
  const { t } = useTranslation();
  const canAsk = text.trim() !== '' && !busy;

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) {
      return;
    }
    event.preventDefault();
    if (canAsk) {
      onAsk();
    }
  };

  return (
    <Stack gap="sm">
      <Group gap="xs">
        {READY_IDS.map((id) => (
          <Button key={id} variant="light" size="xs" disabled={busy} onClick={() => onReady(id)}>
            {t(`questions.ready.${id}`)}
          </Button>
        ))}
      </Group>
      <Textarea
        aria-label={t('questions.label')}
        placeholder={t('questions.placeholder')}
        value={text}
        maxLength={500}
        rows={3}
        disabled={busy}
        onChange={(event) => onTextChange(event.currentTarget.value)}
        onKeyDown={handleKeyDown}
      />
      <Group gap="xs">
        <Button leftSection={<IconSend size={16} />} disabled={!canAsk} onClick={onAsk}>
          {t('questions.ask')}
        </Button>
        <Button variant="default" leftSection={<IconRefresh size={16} />} disabled={busy} onClick={onReset}>
          {t('questions.reset')}
        </Button>
      </Group>
    </Stack>
  );
};
