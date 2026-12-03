import type { QuestionTurn } from '@crm/shared';
import type { ConversationItem } from '../types/questions';
import { daysText } from './orderList';

const MAX_TURNS = 6;
const MAX_QUESTION_LENGTH = 500;
const MAX_ANSWER_LENGTH = 4000;

const listMarker = (item: ConversationItem): string => {
  if (!item.orderList) {
    return '';
  }
  const { days, brand } = item.orderList;
  if (brand) {
    return `[Показано список замовлення: запас на ${daysText(days)}, бренд ${brand}]`;
  }
  return `[Показано список замовлення: запас на ${daysText(days)}]`;
};

const answerText = (item: ConversationItem): string => {
  const marker = listMarker(item);
  if (!marker) {
    return item.answer ?? '';
  }
  if (!item.answer) {
    return marker;
  }
  return `${marker}\n${item.answer}`;
};

/** Last 6 finished items as history for the AI: a marker tells it which table the owner saw. */
export const buildHistory = (items: ConversationItem[]): QuestionTurn[] => {
  const turns: QuestionTurn[] = [];
  for (const item of items) {
    const answer = answerText(item).slice(0, MAX_ANSWER_LENGTH);
    if (answer && !item.loading) {
      turns.push({ question: item.question.slice(0, MAX_QUESTION_LENGTH), answer });
    }
  }
  return turns.slice(-MAX_TURNS);
};
