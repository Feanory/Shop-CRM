import type { AskQuestionResponse, OrderList } from '@crm/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { askQuestion } from '../../api/reportQuestions';
import { getOrderList } from '../../api/reports';
import { render } from '../../test/render';
import { copyText } from '../../utils/clipboard';
import { notifyError, notifySuccess } from '../../utils/notify';
import { QuestionsReport } from './QuestionsReport';

vi.mock('../../api/reports', () => ({ getOrderList: vi.fn() }));
vi.mock('../../api/reportQuestions', () => ({ askQuestion: vi.fn() }));
vi.mock('../../utils/notify', () => ({ notifyError: vi.fn(), notifySuccess: vi.fn() }));
vi.mock('../../utils/clipboard', () => ({ copyText: vi.fn() }));

const HINT =
  'Питання і дані про продажі та залишки обробляє Google Gemini. Не пишіть сюди імена й телефони клієнтів. AI може помилятися.';
const AI_DOWN = 'AI зараз не відповідає. Спробуйте ще раз';

const list: OrderList = {
  days: 14,
  brand: null,
  items: [
    {
      productId: 1,
      sku: 'KL-101',
      name: 'Мус для волосся',
      brand: 'Kallos',
      stock: 4,
      sold: 30,
      order: 10,
      sum: '1200.00',
    },
  ],
  total: '1200.00',
};
const emptyList: OrderList = { days: 14, brand: null, items: [], total: null };

const answer = (text: string): AskQuestionResponse => ({ answer: text, orderList: null, error: null });
const failure = (text: string, orderList: OrderList | null = null): AskQuestionResponse => ({
  answer: null,
  orderList,
  error: text,
});

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const field = () => screen.getByRole('textbox', { name: 'Питання' });
const type = async (text: string) => userEvent.type(field(), text);
const ask = async (text: string) => {
  await type(text);
  await userEvent.click(screen.getByRole('button', { name: 'Запитати' }));
};
const lastBody = () => {
  const calls = vi.mocked(askQuestion).mock.calls;
  return calls[calls.length - 1][0];
};

beforeEach(() => {
  vi.mocked(getOrderList).mockReset().mockResolvedValue(list);
  vi.mocked(askQuestion).mockReset().mockResolvedValue(answer('Ок'));
  vi.mocked(notifyError).mockReset();
  vi.mocked(notifySuccess).mockReset();
  vi.mocked(copyText).mockReset().mockResolvedValue(undefined);
});

describe('QuestionsReport', () => {
  it('AC-1: shows the field, the three ready buttons and the privacy hint', () => {
    render(<QuestionsReport />);

    expect(field()).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Що замовити?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Що погано продається?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Як пройшов тиждень?' })).toBeInTheDocument();
    expect(screen.getByText(HINT)).toBeInTheDocument();
  });

  describe('Що замовити?', () => {
    it('AC-15: shows the table while the explanation is still pending, then the explanation under it', async () => {
      const pending = deferred<AskQuestionResponse>();
      vi.mocked(askQuestion).mockReturnValue(pending.promise);
      render(<QuestionsReport />);

      await userEvent.click(screen.getByRole('button', { name: 'Що замовити?' }));

      expect(await screen.findByText('Мус для волосся')).toBeInTheDocument();
      expect(getOrderList).toHaveBeenCalledWith(14);
      expect(askQuestion).toHaveBeenCalledWith(
        expect.objectContaining({ question: 'Що замовити?', explainOrderList: true }),
      );
      expect(screen.queryByText('Найперше замовте мус')).not.toBeInTheDocument();

      pending.resolve(answer('Найперше замовте мус'));

      expect(await screen.findByText('Найперше замовте мус')).toBeInTheDocument();
      expect(screen.getByText('Мус для волосся')).toBeInTheDocument();
    });

    it('AC-22: shows the question and the loader while the order list is still loading', async () => {
      const pending = deferred<OrderList>();
      vi.mocked(getOrderList).mockReturnValue(pending.promise);
      render(<QuestionsReport />);

      await userEvent.click(screen.getByRole('button', { name: 'Що замовити?' }));

      expect(screen.getByText('Що замовити?', { selector: 'p' })).toBeInTheDocument();
      expect(screen.getByLabelText('Чекаємо відповідь')).toBeInTheDocument();
      expect(askQuestion).not.toHaveBeenCalled();

      pending.resolve(list);

      expect(await screen.findByText('Мус для волосся')).toBeInTheDocument();
    });

    it('AC-14: an empty list says nothing to order and does not call the AI', async () => {
      vi.mocked(getOrderList).mockResolvedValue(emptyList);
      render(<QuestionsReport />);

      await userEvent.click(screen.getByRole('button', { name: 'Що замовити?' }));

      expect(await screen.findByText('Замовляти нічого не треба')).toBeInTheDocument();
      expect(screen.queryByLabelText('Чекаємо відповідь')).not.toBeInTheDocument();
      expect(askQuestion).not.toHaveBeenCalled();
    });

    it('AC-16: an AI error stands under the table, which stays', async () => {
      vi.mocked(askQuestion).mockResolvedValue(failure('AI не зміг пояснити список'));
      render(<QuestionsReport />);

      await userEvent.click(screen.getByRole('button', { name: 'Що замовити?' }));

      expect(await screen.findByText('AI не зміг пояснити список')).toBeInTheDocument();
      expect(screen.getByText('Мус для волосся')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Скопіювати' })).toBeInTheDocument();
    });

    it('AC-16: a rejected explain request keeps the table', async () => {
      vi.mocked(askQuestion).mockRejectedValue(new Error('Network'));
      render(<QuestionsReport />);

      await userEvent.click(screen.getByRole('button', { name: 'Що замовити?' }));

      await waitFor(() => expect(askQuestion).toHaveBeenCalled());
      expect(await screen.findByText('Мус для волосся')).toBeInTheDocument();
    });

    it('notifies and leaves no item when the order list itself fails', async () => {
      const error = new Error('Server down');
      vi.mocked(getOrderList).mockRejectedValue(error);
      render(<QuestionsReport />);

      await userEvent.click(screen.getByRole('button', { name: 'Що замовити?' }));

      await waitFor(() => expect(notifyError).toHaveBeenCalledWith(error));
      expect(askQuestion).not.toHaveBeenCalled();
      expect(screen.queryByLabelText('Чекаємо відповідь')).not.toBeInTheDocument();
      expect(screen.queryByText('Що замовити?', { selector: 'p' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Що замовити?' })).toBeEnabled();
    });
  });

  describe('ready questions', () => {
    it('AC-30: «Що погано продається?» sends its exact question and shows it', async () => {
      render(<QuestionsReport />);

      await userEvent.click(screen.getByRole('button', { name: 'Що погано продається?' }));

      const text = 'Які товари не продавалися останні 60 днів і скільки їх на складі?';
      expect(await screen.findByText(text)).toBeInTheDocument();
      expect(lastBody().question).toBe(text);
    });

    it('AC-30: «Як пройшов тиждень?» sends its exact question and shows it', async () => {
      render(<QuestionsReport />);

      await userEvent.click(screen.getByRole('button', { name: 'Як пройшов тиждень?' }));

      const text = 'Як пройшли останні 7 днів порівняно з попередніми 7?';
      expect(await screen.findByText(text)).toBeInTheDocument();
      expect(lastBody().question).toBe(text);
    });
  });

  describe('typed question', () => {
    it('shows the question at once with a loader, then the answer, and clears the field', async () => {
      const pending = deferred<AskQuestionResponse>();
      vi.mocked(askQuestion).mockReturnValue(pending.promise);
      render(<QuestionsReport />);

      await ask('Скільки продали?');

      expect(screen.getByText('Скільки продали?', { selector: 'p' })).toBeInTheDocument();
      expect(screen.getByLabelText('Чекаємо відповідь')).toBeInTheDocument();
      expect(lastBody().question).toBe('Скільки продали?');

      pending.resolve(answer('Багато'));

      expect(await screen.findByText('Багато')).toBeInTheDocument();
      expect(screen.queryByLabelText('Чекаємо відповідь')).not.toBeInTheDocument();
      expect(field()).toHaveValue('');
    });

    it('AC-16: an error without a table removes the item, notifies and keeps the text in the field', async () => {
      vi.mocked(askQuestion).mockResolvedValue(failure(AI_DOWN));
      render(<QuestionsReport />);

      await ask('Скільки продали?');

      await waitFor(() => expect(notifyError).toHaveBeenCalledTimes(1));
      expect(vi.mocked(notifyError).mock.calls[0][0]).toEqual(new Error(AI_DOWN));
      expect(screen.queryByText('Скільки продали?', { selector: 'p' })).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Чекаємо відповідь')).not.toBeInTheDocument();
      expect(field()).toHaveValue('Скільки продали?');
      expect(field()).toBeEnabled();
    });

    it('AC-33: an error with a table keeps the table and the error, and the text stays in the field', async () => {
      vi.mocked(askQuestion).mockResolvedValue(failure(AI_DOWN, list));
      render(<QuestionsReport />);

      await ask('Що замовити на тиждень?');

      expect(await screen.findByText(AI_DOWN)).toBeInTheDocument();
      expect(screen.getByText('Мус для волосся')).toBeInTheDocument();
      expect(screen.getByText('Що замовити на тиждень?', { selector: 'p' })).toBeInTheDocument();
      expect(notifyError).not.toHaveBeenCalled();
      expect(field()).toHaveValue('Що замовити на тиждень?');
    });

    it('a table in a successful answer is shown with the answer text', async () => {
      vi.mocked(askQuestion).mockResolvedValue({ answer: 'Ось список', orderList: list, error: null });
      render(<QuestionsReport />);

      await ask('Що замовити?!');

      expect(await screen.findByText('Ось список')).toBeInTheDocument();
      expect(screen.getByText('Мус для волосся')).toBeInTheDocument();
    });

    it('a rejected request (network, 500) behaves like an error without a table', async () => {
      const error = new Error('Failed to fetch');
      vi.mocked(askQuestion).mockRejectedValue(error);
      render(<QuestionsReport />);

      await ask('Скільки продали?');

      await waitFor(() => expect(notifyError).toHaveBeenCalledWith(error));
      expect(screen.queryByText('Скільки продали?', { selector: 'p' })).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Чекаємо відповідь')).not.toBeInTheDocument();
      expect(field()).toHaveValue('Скільки продали?');
      expect(field()).toBeEnabled();
    });
  });

  describe('history', () => {
    it('AC-19: a follow-up sends the earlier turns, without the pending question', async () => {
      vi.mocked(askQuestion).mockResolvedValueOnce(answer('A1')).mockResolvedValueOnce(answer('A2'));
      render(<QuestionsReport />);

      await ask('Q1');
      await screen.findByText('A1');
      await ask('Q2');
      await screen.findByText('A2');

      const [first, second] = vi.mocked(askQuestion).mock.calls.map((call) => call[0]);
      expect(first.history ?? []).toEqual([]);
      expect(second.question).toBe('Q2');
      expect(second.history).toEqual([{ question: 'Q1', answer: 'A1' }]);
    });

    it('AC-19: a shown order list reaches the AI as a marker before the explanation', async () => {
      vi.mocked(askQuestion).mockResolvedValueOnce(answer('Пояснення')).mockResolvedValueOnce(answer('A2'));
      render(<QuestionsReport />);

      await userEvent.click(screen.getByRole('button', { name: 'Що замовити?' }));
      await screen.findByText('Пояснення');
      await ask('а тільки Kallos?');
      await screen.findByText('A2');

      const history = lastBody().history ?? [];
      expect(history).toHaveLength(1);
      expect(history[0].question).toBe('Що замовити?');
      expect(history[0].answer).toContain('[Показано список замовлення: запас на 14 днів]');
      expect(history[0].answer).toContain('Пояснення');
    });

    it('AC-19: a failed question without a table is not sent as history', async () => {
      vi.mocked(askQuestion).mockResolvedValueOnce(failure(AI_DOWN)).mockResolvedValueOnce(answer('A2'));
      render(<QuestionsReport />);

      await ask('Q1');
      await waitFor(() => expect(notifyError).toHaveBeenCalled());
      await userEvent.clear(field());
      await ask('Q2');
      await screen.findByText('A2');

      expect(lastBody().history ?? []).toEqual([]);
    });

    it('AC-20: «Почати спочатку» clears the conversation and the next question has no history', async () => {
      vi.mocked(askQuestion).mockResolvedValueOnce(answer('A1')).mockResolvedValueOnce(answer('A2'));
      render(<QuestionsReport />);
      await ask('Q1');
      await screen.findByText('A1');

      await userEvent.click(screen.getByRole('button', { name: 'Почати спочатку' }));

      expect(screen.queryByText('Q1')).not.toBeInTheDocument();
      expect(screen.queryByText('A1')).not.toBeInTheDocument();

      await ask('Q2');
      await screen.findByText('A2');
      expect(lastBody().history ?? []).toEqual([]);
    });

    it('AC-20: remounting (changing the Reports tab) clears the conversation and the history', async () => {
      vi.mocked(askQuestion).mockResolvedValueOnce(answer('A1')).mockResolvedValueOnce(answer('A2'));
      const first = render(<QuestionsReport />);
      await ask('Q1');
      await screen.findByText('A1');

      first.unmount();
      render(<QuestionsReport />);

      expect(screen.queryByText('Q1')).not.toBeInTheDocument();
      expect(screen.queryByText('A1')).not.toBeInTheDocument();

      await ask('Q2');
      await screen.findByText('A2');
      expect(lastBody().history ?? []).toEqual([]);
    });
  });

  it('AC-22: shows a loader and disables the field, ask, reset and ready buttons while waiting', async () => {
    const pending = deferred<AskQuestionResponse>();
    vi.mocked(askQuestion).mockReturnValue(pending.promise);
    render(<QuestionsReport />);

    await ask('Скільки продали?');

    expect(screen.getByLabelText('Чекаємо відповідь')).toBeInTheDocument();
    expect(field()).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Запитати' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Почати спочатку' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Що замовити?' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Що погано продається?' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Як пройшов тиждень?' })).toBeDisabled();

    pending.resolve(answer('Готово'));

    await screen.findByText('Готово');
    expect(field()).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Почати спочатку' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Що замовити?' })).toBeEnabled();
  });

  it('AC-22: the buttons are disabled while the order explanation is pending', async () => {
    const pending = deferred<AskQuestionResponse>();
    vi.mocked(askQuestion).mockReturnValue(pending.promise);
    render(<QuestionsReport />);

    await userEvent.click(screen.getByRole('button', { name: 'Що замовити?' }));
    await screen.findByText('Мус для волосся');

    expect(screen.getByLabelText('Чекаємо відповідь')).toBeInTheDocument();
    expect(field()).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Почати спочатку' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Що замовити?' })).toBeDisabled();
  });

  describe('copying', () => {
    it('AC-13: copies one line per product and says so', async () => {
      render(<QuestionsReport />);
      await userEvent.click(screen.getByRole('button', { name: 'Що замовити?' }));
      await screen.findByText('Мус для волосся');

      await userEvent.click(screen.getByRole('button', { name: 'Скопіювати' }));

      expect(copyText).toHaveBeenCalledWith('Мус для волосся (KL-101) — 10 шт');
      await waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Список скопійовано'));
      expect(notifyError).not.toHaveBeenCalled();
    });

    it('AC-13: shows the error when the browser refuses to copy', async () => {
      const error = new Error('Не вдалося скопіювати список');
      vi.mocked(copyText).mockRejectedValue(error);
      render(<QuestionsReport />);
      await userEvent.click(screen.getByRole('button', { name: 'Що замовити?' }));
      await screen.findByText('Мус для волосся');

      await userEvent.click(screen.getByRole('button', { name: 'Скопіювати' }));

      await waitFor(() => expect(notifyError).toHaveBeenCalledWith(error));
      expect(notifySuccess).not.toHaveBeenCalled();
    });
  });
});
