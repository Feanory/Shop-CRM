import type { Language, QuestionTurn } from '@crm/shared';
import { i18n } from '../i18n';
import type { ConversationItem } from '../types/questions';
import { daysText } from './orderList';

const MAX_TURNS = 6;
const MAX_QUESTION_LENGTH = 500;
const MAX_ANSWER_LENGTH = 4000;

/** The brand is added in code, never passed through i18next, so "{{" or "$t(" in it stay as typed. */
const listMarker = (item: ConversationItem, language: Language): string => {
  if (!item.orderList) {
    return '';
  }
  const { days, brand } = item.orderList;
  const t = i18n.getFixedT(language);
  const text = t('questions.markerText', { days: daysText(days, language) });
  if (brand) {
    return `[${text}, ${t('questions.markerBrand')} ${brand}]`;
  }
  return `[${text}]`;
};

const answerText = (item: ConversationItem, language: Language): string => {
  const marker = listMarker(item, language);
  if (!marker) {
    return item.answer ?? '';
  }
  if (!item.answer) {
    return marker;
  }
  return `${marker}\n${item.answer}`;
};

/** Last 6 finished items as history for the AI: a marker tells it which table the owner saw. */
export const buildHistory = (items: ConversationItem[], language: Language): QuestionTurn[] => {
  const turns: QuestionTurn[] = [];
  for (const item of items) {
    const answer = answerText(item, language).slice(0, MAX_ANSWER_LENGTH);
    if (answer && !item.loading) {
      turns.push({ question: item.question.slice(0, MAX_QUESTION_LENGTH), answer });
    }
  }
  return turns.slice(-MAX_TURNS);
};
