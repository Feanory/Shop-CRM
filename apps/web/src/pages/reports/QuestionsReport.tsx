import type { AskQuestionResponse, OrderList } from '@crm/shared';
import { Stack, Text } from '@mantine/core';
import { useState } from 'react';
import { askQuestion } from '../../api/reportQuestions';
import { getOrderList } from '../../api/reports';
import { QuestionForm } from '../../components/QuestionForm';
import { QuestionTurns } from '../../components/QuestionTurns';
import type { ConversationItem } from '../../types/questions';
import { copyText } from '../../utils/clipboard';
import { errorMessage } from '../../utils/errorMessage';
import { notifyError, notifySuccess } from '../../utils/notify';
import { orderListText } from '../../utils/orderList';
import { buildHistory } from '../../utils/questionHistory';

const HINT =
  'Питання і дані про продажі та залишки обробляє Google Gemini. Не пишіть сюди імена й телефони клієнтів. AI може помилятися.';
const ORDER_QUESTION = 'Що замовити?';
const ORDER_DAYS = 14;
const READY_QUESTIONS: Record<string, string> = {
  'Що погано продається?': 'Які товари не продавалися останні 60 днів і скільки їх на складі?',
  'Як пройшов тиждень?': 'Як пройшли останні 7 днів порівняно з попередніми 7?',
};

/** Ask the AI about sales and stock; the conversation lives only until the tab changes. */
export const QuestionsReport = () => {
  const [items, setItems] = useState<ConversationItem[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const addItem = (item: ConversationItem) => setItems((current) => [...current, item]);
  const changeLast = (change: Partial<ConversationItem>) =>
    setItems((current) => current.map((item, index) => (index === current.length - 1 ? { ...item, ...change } : item)));
  const removeLast = () => setItems((current) => current.slice(0, -1));

  /** Sends a question; returns true when the answer came without an error. */
  const send = async (question: string): Promise<boolean> => {
    const history = buildHistory(items);
    addItem({ question, answer: null, orderList: null, error: null, loading: true });
    setBusy(true);
    try {
      const response: AskQuestionResponse = await askQuestion({ question, history });
      if (response.error && !response.orderList) {
        removeLast();
        notifyError(new Error(response.error));
        return false;
      }
      changeLast({ answer: response.answer, orderList: response.orderList, error: response.error, loading: false });
      return !response.error;
    } catch (error) {
      removeLast();
      notifyError(error);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const askOrderList = async () => {
    const history = buildHistory(items);
    addItem({ question: ORDER_QUESTION, answer: null, orderList: null, error: null, loading: true });
    setBusy(true);
    let list: OrderList;
    try {
      list = await getOrderList(ORDER_DAYS);
    } catch (error) {
      removeLast();
      notifyError(error);
      setBusy(false);
      return;
    }
    const empty = list.items.length === 0;
    changeLast({ orderList: list, loading: !empty });
    if (empty) {
      setBusy(false);
      return;
    }
    try {
      const response = await askQuestion({ question: ORDER_QUESTION, history, explainOrderList: true });
      changeLast({ answer: response.answer, error: response.error, loading: false });
    } catch (error) {
      changeLast({ error: errorMessage(error), loading: false });
    } finally {
      setBusy(false);
    }
  };

  const handleAsk = async () => {
    if (await send(text.trim())) {
      setText('');
    }
  };

  const handleReady = (label: string) => {
    if (label === ORDER_QUESTION) {
      return askOrderList();
    }
    return send(READY_QUESTIONS[label]);
  };

  const handleCopy = async (list: OrderList) => {
    try {
      await copyText(orderListText(list.items));
      notifySuccess('Список скопійовано');
    } catch (error) {
      notifyError(error);
    }
  };

  return (
    <Stack>
      <Text size="sm" c="dimmed">
        {HINT}
      </Text>
      <QuestionTurns items={items} onCopy={handleCopy} />
      <QuestionForm
        text={text}
        busy={busy}
        onTextChange={setText}
        onAsk={handleAsk}
        onReady={handleReady}
        onReset={() => setItems([])}
      />
    </Stack>
  );
};
