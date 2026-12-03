import type { OrderList } from '@crm/shared';
import { Loader, Paper, Stack, Text } from '@mantine/core';
import type { ConversationItem } from '../types/questions';
import { OrderListTable } from './OrderListTable';

interface QuestionTurnsProps {
  items: ConversationItem[];
  onCopy: (list: OrderList) => void;
}

/** The conversation, oldest first: question, order table, answer or error. Text is shown as plain characters. */
export const QuestionTurns = ({ items, onCopy }: QuestionTurnsProps) => (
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
          {item.loading && <Loader size="sm" aria-label="Чекаємо відповідь" />}
          {item.answer && <Text style={{ whiteSpace: 'pre-wrap' }}>{item.answer}</Text>}
          {item.error && <Text c="red">{item.error}</Text>}
        </Stack>
      );
    })}
  </Stack>
);
