import { Button, Group, Stack, Textarea } from '@mantine/core';
import { IconRefresh, IconSend } from '@tabler/icons-react';
import type { KeyboardEvent } from 'react';

const READY_QUESTIONS = ['Що замовити?', 'Що погано продається?', 'Як пройшов тиждень?'];

interface QuestionFormProps {
  text: string;
  busy: boolean;
  onTextChange: (text: string) => void;
  onAsk: () => void;
  onReady: (label: string) => void;
  onReset: () => void;
}

/** Question box with ready-made questions; Enter asks, Shift+Enter adds a line. */
export const QuestionForm = ({ text, busy, onTextChange, onAsk, onReady, onReset }: QuestionFormProps) => {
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
        {READY_QUESTIONS.map((label) => (
          <Button key={label} variant="light" size="xs" disabled={busy} onClick={() => onReady(label)}>
            {label}
          </Button>
        ))}
      </Group>
      <Textarea
        aria-label="Питання"
        placeholder="Запитайте про продажі, залишки або замовлення"
        value={text}
        maxLength={500}
        rows={3}
        disabled={busy}
        onChange={(event) => onTextChange(event.currentTarget.value)}
        onKeyDown={handleKeyDown}
      />
      <Group gap="xs">
        <Button leftSection={<IconSend size={16} />} disabled={!canAsk} onClick={onAsk}>
          Запитати
        </Button>
        <Button variant="default" leftSection={<IconRefresh size={16} />} disabled={busy} onClick={onReset}>
          Почати спочатку
        </Button>
      </Group>
    </Stack>
  );
};
