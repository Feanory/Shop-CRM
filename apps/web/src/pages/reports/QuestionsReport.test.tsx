import type { ApiErrorInfo, AskQuestionResponse, Language, OrderList } from '@crm/shared';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { askQuestion } from '../../api/reportQuestions';
import { getOrderList } from '../../api/reports';
import { ApiError } from '../../api/request';
import { i18n } from '../../i18n';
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
const AI_DOWN_INFO: ApiErrorInfo = { code: 'AI_UNAVAILABLE', message: 'AI is not answering now. Try again' };
const EXPLAIN_INFO: ApiErrorInfo = { code: 'AI_EXPLAIN_FAILED', message: 'AI could not explain the list' };

// The existing tests run in Ukrainian: their texts are the ones the page had before the translation.
const renderReport = (language: Language = 'uk') => render(<QuestionsReport />, { language });
const switchTo = (language: Language) =>
  act(async () => {
    await i18n.changeLanguage(language);
  });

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
const failure = (error: ApiErrorInfo, orderList: OrderList | null = null): AskQuestionResponse => ({
  answer: null,
  orderList,
  error,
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
    renderReport();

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
      renderReport();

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
      renderReport();

      await userEvent.click(screen.getByRole('button', { name: 'Що замовити?' }));

      expect(screen.getByText('Що замовити?', { selector: 'p' })).toBeInTheDocument();
      expect(screen.getByLabelText('Чекаємо відповідь')).toBeInTheDocument();
      expect(askQuestion).not.toHaveBeenCalled();

      pending.resolve(list);

      expect(await screen.findByText('Мус для волосся')).toBeInTheDocument();
    });

    it('AC-14: an empty list says nothing to order and does not call the AI', async () => {
      vi.mocked(getOrderList).mockResolvedValue(emptyList);
      renderReport();

      await userEvent.click(screen.getByRole('button', { name: 'Що замовити?' }));

      expect(await screen.findByText('Замовляти нічого не треба')).toBeInTheDocument();
      expect(screen.queryByLabelText('Чекаємо відповідь')).not.toBeInTheDocument();
      expect(askQuestion).not.toHaveBeenCalled();
    });

    it('AC-16: an AI error stands under the table, which stays', async () => {
      vi.mocked(askQuestion).mockResolvedValue(failure(EXPLAIN_INFO));
      renderReport();

      await userEvent.click(screen.getByRole('button', { name: 'Що замовити?' }));

      expect(await screen.findByText('AI не зміг пояснити список')).toBeInTheDocument();
      expect(screen.getByText('Мус для волосся')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Скопіювати' })).toBeInTheDocument();
    });

    it('AC-16: a rejected explain request keeps the table', async () => {
      vi.mocked(askQuestion).mockRejectedValue(new Error('Network'));
      renderReport();

      await userEvent.click(screen.getByRole('button', { name: 'Що замовити?' }));

      await waitFor(() => expect(askQuestion).toHaveBeenCalled());
      expect(await screen.findByText('Мус для волосся')).toBeInTheDocument();
    });

    it('notifies and leaves no item when the order list itself fails', async () => {
      const error = new Error('Server down');
      vi.mocked(getOrderList).mockRejectedValue(error);
      renderReport();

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
      renderReport();

      await userEvent.click(screen.getByRole('button', { name: 'Що погано продається?' }));

      const text = 'Які товари не продавалися останні 60 днів і скільки їх на складі?';
      expect(await screen.findByText(text)).toBeInTheDocument();
      expect(lastBody().question).toBe(text);
    });

    it('AC-30: «Як пройшов тиждень?» sends its exact question and shows it', async () => {
      renderReport();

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
      renderReport();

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
      vi.mocked(askQuestion).mockResolvedValue(failure(AI_DOWN_INFO));
      renderReport();

      await ask('Скільки продали?');

      await waitFor(() => expect(notifyError).toHaveBeenCalledTimes(1));
      const shown = vi.mocked(notifyError).mock.calls[0][0];
      expect(shown).toBeInstanceOf(ApiError);
      expect(shown).toMatchObject({ code: 'AI_UNAVAILABLE', message: AI_DOWN_INFO.message });
      expect(screen.queryByText('Скільки продали?', { selector: 'p' })).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Чекаємо відповідь')).not.toBeInTheDocument();
      expect(field()).toHaveValue('Скільки продали?');
      expect(field()).toBeEnabled();
    });

    it('AC-33: an error with a table keeps the table and the error, and the text stays in the field', async () => {
      vi.mocked(askQuestion).mockResolvedValue(failure(AI_DOWN_INFO, list));
      renderReport();

      await ask('Що замовити на тиждень?');

      expect(await screen.findByText(AI_DOWN)).toBeInTheDocument();
      expect(screen.getByText('Мус для волосся')).toBeInTheDocument();
      expect(screen.getByText('Що замовити на тиждень?', { selector: 'p' })).toBeInTheDocument();
      expect(notifyError).not.toHaveBeenCalled();
      expect(field()).toHaveValue('Що замовити на тиждень?');
    });

    it('a table in a successful answer is shown with the answer text', async () => {
      vi.mocked(askQuestion).mockResolvedValue({ answer: 'Ось список', orderList: list, error: null });
      renderReport();

      await ask('Що замовити?!');

      expect(await screen.findByText('Ось список')).toBeInTheDocument();
      expect(screen.getByText('Мус для волосся')).toBeInTheDocument();
    });

    it('a rejected request (network, 500) behaves like an error without a table', async () => {
      const error = new Error('Failed to fetch');
      vi.mocked(askQuestion).mockRejectedValue(error);
      renderReport();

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
      renderReport();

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
      renderReport();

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
      vi.mocked(askQuestion).mockResolvedValueOnce(failure(AI_DOWN_INFO)).mockResolvedValueOnce(answer('A2'));
      renderReport();

      await ask('Q1');
      await waitFor(() => expect(notifyError).toHaveBeenCalled());
      await userEvent.clear(field());
      await ask('Q2');
      await screen.findByText('A2');

      expect(lastBody().history ?? []).toEqual([]);
    });

    it('AC-20: «Почати спочатку» clears the conversation and the next question has no history', async () => {
      vi.mocked(askQuestion).mockResolvedValueOnce(answer('A1')).mockResolvedValueOnce(answer('A2'));
      renderReport();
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
      const first = renderReport();
      await ask('Q1');
      await screen.findByText('A1');

      first.unmount();
      renderReport();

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
    renderReport();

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
    renderReport();

    await userEvent.click(screen.getByRole('button', { name: 'Що замовити?' }));
    await screen.findByText('Мус для волосся');

    expect(screen.getByLabelText('Чекаємо відповідь')).toBeInTheDocument();
    expect(field()).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Почати спочатку' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Що замовити?' })).toBeDisabled();
  });

  describe('copying', () => {
    it('AC-13: copies one line per product and says so', async () => {
      renderReport();
      await userEvent.click(screen.getByRole('button', { name: 'Що замовити?' }));
      await screen.findByText('Мус для волосся');

      await userEvent.click(screen.getByRole('button', { name: 'Скопіювати' }));

      expect(copyText).toHaveBeenCalledWith('Мус для волосся (KL-101) — 10 шт');
      await waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Список скопійовано'));
      expect(notifyError).not.toHaveBeenCalled();
    });

    it('copies the supplier text in English when the language is English', async () => {
      renderReport('en');
      await userEvent.click(screen.getByRole('button', { name: 'What to order?' }));
      await screen.findByText('Мус для волосся');

      await userEvent.click(screen.getByRole('button', { name: 'Copy' }));

      expect(copyText).toHaveBeenCalledWith('Мус для волосся (KL-101) — 10 pcs');
    });

    it('copies the supplier text in the language chosen after the list was shown', async () => {
      renderReport('uk');
      await userEvent.click(screen.getByRole('button', { name: 'Що замовити?' }));
      await screen.findByText('Мус для волосся');

      await switchTo('en');
      await userEvent.click(screen.getByRole('button', { name: 'Copy' }));

      expect(copyText).toHaveBeenCalledWith('Мус для волосся (KL-101) — 10 pcs');
    });

    it('AC-13: shows the error when the browser refuses to copy', async () => {
      const error = new Error('Не вдалося скопіювати список');
      vi.mocked(copyText).mockRejectedValue(error);
      renderReport();
      await userEvent.click(screen.getByRole('button', { name: 'Що замовити?' }));
      await screen.findByText('Мус для волосся');

      await userEvent.click(screen.getByRole('button', { name: 'Скопіювати' }));

      await waitFor(() => expect(notifyError).toHaveBeenCalledWith(error));
      expect(notifySuccess).not.toHaveBeenCalled();
    });
  });

  describe('language (AC-25)', () => {
    const typedField = () => screen.getByRole('textbox', { name: 'Question' });
    const askEnglish = async (text: string) => {
      await userEvent.type(typedField(), text);
      await userEvent.click(screen.getByRole('button', { name: 'Ask' }));
    };
    const EN_HINT =
      'Questions and sales and stock data are processed by Google Gemini. Do not write customer names or phone numbers here. AI can make mistakes.';

    it('AC-25: shows the English hint, field and ready buttons', () => {
      renderReport('en');

      expect(screen.getByText(EN_HINT)).toBeInTheDocument();
      expect(typedField()).toHaveAttribute('placeholder', 'Ask about sales, stock or orders');
      expect(screen.getByRole('button', { name: 'What to order?' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'What sells poorly?' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'How did the week go?' })).toBeInTheDocument();
    });

    it('AC-25: a typed question carries the UI language', async () => {
      renderReport('en');
      await askEnglish('How much did we sell yesterday?');
      await screen.findByText('Ок');
      expect(lastBody()).toMatchObject({ question: 'How much did we sell yesterday?', language: 'en' });
    });

    it('AC-25: a typed question in Ukrainian carries uk', async () => {
      renderReport('uk');
      await ask('Скільки продали?');
      await screen.findByText('Ок');
      expect(lastBody().language).toBe('uk');
    });

    it('AC-25: the language is the one current at the moment of asking, after a switch', async () => {
      renderReport('uk');
      await ask('Q1');
      await screen.findByText('Ок');
      expect(lastBody().language).toBe('uk');

      await switchTo('en');
      await userEvent.type(typedField(), 'Q2');
      await userEvent.click(screen.getByRole('button', { name: 'Ask' }));
      await waitFor(() => expect(vi.mocked(askQuestion)).toHaveBeenCalledTimes(2));

      expect(lastBody().language).toBe('en');
    });

    it.each([
      ['en', 'What sells poorly?', 'Which products have not sold in the last 60 days and how many are in stock?'],
      ['en', 'How did the week go?', 'How did the last 7 days go compared to the previous 7?'],
      ['uk', 'Що погано продається?', 'Які товари не продавалися останні 60 днів і скільки їх на складі?'],
      ['uk', 'Як пройшов тиждень?', 'Як пройшли останні 7 днів порівняно з попередніми 7?'],
    ] as const)(
      'AC-25: the %s ready button "%s" sends the full question and the language',
      async (language, label, full) => {
        renderReport(language);

        await userEvent.click(screen.getByRole('button', { name: label }));

        expect(await screen.findByText(full)).toBeInTheDocument();
        expect(lastBody()).toMatchObject({ question: full, language });
      },
    );

    it('AC-25: "What to order?" in English asks the explanation with the language and the English question', async () => {
      renderReport('en');

      await userEvent.click(screen.getByRole('button', { name: 'What to order?' }));
      await screen.findByText('Ок');

      expect(askQuestion).toHaveBeenCalledWith(
        expect.objectContaining({ question: 'What to order?', explainOrderList: true, language: 'en' }),
      );
    });

    it('AC-25: "Що замовити?" in Ukrainian asks the explanation with uk', async () => {
      renderReport('uk');

      await userEvent.click(screen.getByRole('button', { name: 'Що замовити?' }));
      await screen.findByText('Ок');

      expect(askQuestion).toHaveBeenCalledWith(
        expect.objectContaining({ question: 'Що замовити?', explainOrderList: true, language: 'uk' }),
      );
    });

    it('AC-25: the waiting label is translated', async () => {
      const pending = deferred<AskQuestionResponse>();
      vi.mocked(askQuestion).mockReturnValue(pending.promise);
      renderReport('en');

      await askEnglish('Q');

      expect(screen.getByLabelText('Waiting for the answer')).toBeInTheDocument();
    });

    it('AC-25: the history marker is built in the current language', async () => {
      vi.mocked(askQuestion).mockResolvedValueOnce(answer('Explained')).mockResolvedValueOnce(answer('A2'));
      renderReport('en');

      await userEvent.click(screen.getByRole('button', { name: 'What to order?' }));
      await screen.findByText('Explained');
      await askEnglish('only Kallos?');
      await screen.findByText('A2');

      const history = lastBody().history ?? [];
      expect(history[0].question).toBe('What to order?');
      expect(history[0].answer).toBe('[Shown order list: stock for 14 days]\nExplained');
    });

    it('AC-25: questions already asked stay in the language they were asked in after a switch', async () => {
      renderReport('uk');
      await userEvent.click(screen.getByRole('button', { name: 'Що погано продається?' }));
      const full = 'Які товари не продавалися останні 60 днів і скільки їх на складі?';
      await screen.findByText(full);

      await switchTo('en');

      expect(screen.getByText(full)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'What sells poorly?' })).toBeInTheDocument();
    });

    it('AC-25: the typed text and the conversation survive a language switch', async () => {
      vi.mocked(askQuestion).mockResolvedValueOnce(answer('A1'));
      renderReport('uk');
      await ask('Q1');
      await screen.findByText('A1');
      await userEvent.type(field(), 'ще не надіслано');

      await switchTo('en');

      expect(screen.getByText('Q1')).toBeInTheDocument();
      expect(screen.getByText('A1')).toBeInTheDocument();
      expect(typedField()).toHaveValue('ще не надіслано');
    });

    it('AC-25: ready buttons work by id after a switch (no label lookup)', async () => {
      renderReport('uk');
      await switchTo('en');

      await userEvent.click(screen.getByRole('button', { name: 'How did the week go?' }));

      expect(await screen.findByText('How did the last 7 days go compared to the previous 7?')).toBeInTheDocument();
    });

    it('AC-25: the copied list uses the current language and the toast is translated', async () => {
      renderReport('en');
      await userEvent.click(screen.getByRole('button', { name: 'What to order?' }));
      await screen.findByText('Мус для волосся');

      await userEvent.click(screen.getByRole('button', { name: 'Copy' }));

      expect(copyText).toHaveBeenCalledWith('Мус для волосся (KL-101) — 10 pcs');
      await waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('List copied'));
    });

    it('AC-25: the copied list in Ukrainian says "шт" and the toast is the old text', async () => {
      renderReport('uk');
      await userEvent.click(screen.getByRole('button', { name: 'Що замовити?' }));
      await screen.findByText('Мус для волосся');

      await userEvent.click(screen.getByRole('button', { name: 'Скопіювати' }));

      expect(copyText).toHaveBeenCalledWith('Мус для волосся (KL-101) — 10 шт');
      await waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Список скопійовано'));
    });

    it('AC-25: an in-band error without a table goes to the toast as an ApiError with its code', async () => {
      vi.mocked(askQuestion).mockResolvedValue(failure(AI_DOWN_INFO));
      renderReport('en');

      await askEnglish('Q');

      await waitFor(() => expect(notifyError).toHaveBeenCalledTimes(1));
      const shown = vi.mocked(notifyError).mock.calls[0][0] as ApiError;
      expect(shown).toBeInstanceOf(ApiError);
      expect(shown.code).toBe('AI_UNAVAILABLE');
      expect(shown.message).toBe('AI is not answering now. Try again');
    });

    it('AC-25: an in-band error under the table is translated, and follows a later language switch', async () => {
      vi.mocked(askQuestion).mockResolvedValue(failure(EXPLAIN_INFO));
      renderReport('en');

      await userEvent.click(screen.getByRole('button', { name: 'What to order?' }));
      expect(await screen.findByText('AI could not explain the list')).toBeInTheDocument();

      await switchTo('uk');

      expect(screen.getByText('AI не зміг пояснити список')).toBeInTheDocument();
      expect(screen.queryByText('AI could not explain the list')).not.toBeInTheDocument();
    });

    it('AC-25: an in-band error with a table after a typed question is translated too', async () => {
      vi.mocked(askQuestion).mockResolvedValue(failure(AI_DOWN_INFO, list));
      renderReport('uk');

      await ask('Що замовити на тиждень?');

      expect(await screen.findByText(AI_DOWN)).toBeInTheDocument();
    });

    it('AC-25: a rejected explain request shows its own error, translated by code', async () => {
      const rejected = new ApiError('AI is not answering now. Try again', 503);
      rejected.code = 'AI_UNAVAILABLE';
      vi.mocked(askQuestion).mockRejectedValue(rejected);
      renderReport('uk');

      await userEvent.click(screen.getByRole('button', { name: 'Що замовити?' }));

      expect(await screen.findByText(AI_DOWN)).toBeInTheDocument();
      expect(screen.getByText('Мус для волосся')).toBeInTheDocument();
    });
  });
});
