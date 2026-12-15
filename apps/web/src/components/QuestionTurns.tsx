import type { OrderList } from '@crm/shared';
import { Loader, Paper, Stack, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import type { ConversationItem } from '../types/questions';
import { errorMessage } from '../utils/errorMessage';
import { OrderListTable } from './OrderListTable';

interface QuestionTurnsProps {
  items: ConversationItem[];
  onCopy: (list: OrderList) => void;
}

/** The conversation, oldest first: question, order table, answer or error. Text is shown as plain characters. */
export const QuestionTurns = ({ items, onCopy }: QuestionTurnsProps) => {
  // Subscribing to the language re-renders the errors, which are translated at render time.
  const { t } = useTranslation();

  return (
    <Stack gap="lg">
      {items.map((item, index) => {
        const { orderList } = item;
        return (
          <Stack key={index} gap="sm">
            <Paper withBorder p="sm" bg="var(--mantine-color-gray-light)">
              <Text fw={500} style={{ whiteSpace: 'pre-wrap' }}>
                {item.question}
              </Text>
            </Paper>
            {orderList && <OrderListTable list={orderList} onCopy={() => onCopy(orderList)} />}
            {item.loading && <Loader size="sm" aria-label={t('questions.waiting')} />}
            {item.answer && <Text style={{ whiteSpace: 'pre-wrap' }}>{item.answer}</Text>}
            {item.error && <Text c="red">{errorMessage(item.error)}</Text>}
          </Stack>
        );
      })}
    </Stack>
  );
};
