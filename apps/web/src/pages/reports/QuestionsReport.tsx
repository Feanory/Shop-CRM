import type { AskQuestionResponse, OrderList } from '@crm/shared';
import { Stack, Text } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { askQuestion } from '../../api/reportQuestions';
import { getOrderList } from '../../api/reports';
import { apiErrorFromInfo } from '../../api/request';
import { QuestionForm } from '../../components/QuestionForm';
import type { ReadyQuestionId } from '../../components/QuestionForm';
import { QuestionTurns } from '../../components/QuestionTurns';
import { useFormat } from '../../hooks/useFormat';
import { useLanguage } from '../../hooks/useLanguage';
import type { ConversationItem } from '../../types/questions';
import { copyText } from '../../utils/clipboard';
import { notifyError, notifySuccess } from '../../utils/notify';
import { buildHistory } from '../../utils/questionHistory';

const ORDER_DAYS = 14;

/** Ask the AI about sales and stock; the conversation lives only until the tab changes. */
export const QuestionsReport = () => {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const { orderListText } = useFormat();
  const [items, setItems] = useState<ConversationItem[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const addItem = (item: ConversationItem) => setItems((current) => [...current, item]);
  const changeLast = (change: Partial<ConversationItem>) =>
    setItems((current) => current.map((item, index) => (index === current.length - 1 ? { ...item, ...change } : item)));
  const removeLast = () => setItems((current) => current.slice(0, -1));

  /** Sends a question; returns true when the answer came without an error. */
  const send = async (question: string): Promise<boolean> => {
    const history = buildHistory(items, language);
    addItem({ question, answer: null, orderList: null, error: null, loading: true });
    setBusy(true);
    try {
      const response: AskQuestionResponse = await askQuestion({ question, history, language });
      if (response.error && !response.orderList) {
        removeLast();
        notifyError(apiErrorFromInfo(response.error));
        return false;
      }
      const error = response.error ? apiErrorFromInfo(response.error) : null;
      changeLast({ answer: response.answer, orderList: response.orderList, error, loading: false });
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
    const question = t('questions.ready.order');
    const history = buildHistory(items, language);
    addItem({ question, answer: null, orderList: null, error: null, loading: true });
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
      const response = await askQuestion({ question, history, explainOrderList: true, language });
      const error = response.error ? apiErrorFromInfo(response.error) : null;
      changeLast({ answer: response.answer, error, loading: false });
    } catch (error) {
      changeLast({ error: error instanceof Error ? error : new Error(String(error)), loading: false });
    } finally {
      setBusy(false);
    }
  };

  const handleAsk = async () => {
    if (await send(text.trim())) {
      setText('');
    }
  };

  const handleReady = (id: ReadyQuestionId) => {
    if (id === 'order') {
      return askOrderList();
    }
    return send(t(`questions.full.${id}`));
  };

  const handleCopy = async (list: OrderList) => {
    try {
      await copyText(orderListText(list.items));
      notifySuccess(t('questions.copied'));
    } catch (error) {
      notifyError(error);
    }
  };

  return (
    <Stack>
      <Text size="sm" c="dimmed">
        {t('questions.hint')}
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
