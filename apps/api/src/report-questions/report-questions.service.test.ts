import { describe, expect, it, vi } from 'vitest';
import type { OrderList } from '@crm/shared';
import { AI_TOOL_DEFINITIONS } from './ai-tools.js';
import type { AiToolsService, ToolOutcome } from './ai-tools.js';
import type { CreateInteractionParams, GeminiClient } from './gemini-client.js';
import { GeminiError } from './gemini-errors.js';

// T-11: the in-band `error` is an ApiErrorInfo { code, message } with the English catalog text.
const AI_TEXT = {
  notConfigured: { code: 'AI_NOT_CONFIGURED', message: 'AI is not set up: add a Gemini key to the server settings' },
  keyRejected: { code: 'AI_KEY_REJECTED', message: 'Gemini did not accept the key. Check it in the server settings' },
  rateLimited: { code: 'AI_RATE_LIMITED', message: 'The free Gemini limit is used up. Try later' },
  unavailable: { code: 'AI_UNAVAILABLE', message: 'AI is not answering now. Try again' },
  requestRejected: {
    code: 'AI_REQUEST_REJECTED',
    message: 'Gemini rejected the request. Check the model settings on the server',
  },
};
import { buildSystemInstruction } from './system-instruction.js';
import { ReportQuestionsService } from './report-questions.service.js';

const NOW = new Date('2026-12-02T22:30:00.000Z');
const FAILED = { code: 'AI_ANSWER_FAILED', message: 'AI could not answer. Try asking differently' };
const FAILED_EXPLAIN = { code: 'AI_EXPLAIN_FAILED', message: 'AI could not explain the list' };

const text = (value: string) => ({ type: 'model_output', content: [{ type: 'text', text: value }] });
const call = (id: string, name: string, args: unknown = {}) => ({ type: 'function_call', id, name, arguments: args });
const userInput = (value: string) => ({ type: 'user_input', content: [{ type: 'text', text: value }] });
const THOUGHT = { type: 'thought', signature: 'sig-1' };

const LIST: OrderList = {
  days: 7,
  brand: 'Kallos',
  items: [
    {
      productId: 1,
      sku: 'KL-101',
      name: 'Мус для волосся',
      brand: 'Kallos',
      stock: 4,
      sold: 30,
      order: 3,
      sum: '360.00',
    },
  ],
  total: '360.00',
};
const okOutcome = (rows: Record<string, unknown>[] = [{ name: 'Мус' }], orderList?: OrderList): ToolOutcome => ({
  ok: true,
  result: { total: rows.length, rows },
  orderList,
});

type Reply = { steps: unknown[] } | Error;

const PRIMARY = 'gemini-3.8-flash';
const FALLBACK = 'gemini-3.5-flash-lite';

const setup = (replies: Reply[], outcomes: ToolOutcome[] = [], models: string[] = [PRIMARY, FALLBACK]) => {
  const requests: CreateInteractionParams[] = [];
  let next = 0;
  const createInteraction = vi.fn(async (params: CreateInteractionParams) => {
    // Copy the input: an implementation may keep appending to one array between rounds.
    requests.push({ ...params, input: structuredClone(params.input) });
    const reply = replies[next];
    next += 1;
    if (reply === undefined) {
      throw new Error('unexpected extra request to Gemini');
    }
    if (reply instanceof Error) {
      throw reply;
    }
    return reply;
  });
  let nextOutcome = 0;
  const run = vi.fn(async () => {
    const outcome = outcomes[nextOutcome] ?? okOutcome();
    nextOutcome += 1;
    return outcome;
  });
  const service = new ReportQuestionsService(
    { run } as unknown as AiToolsService,
    { models, createInteraction } as GeminiClient,
  );
  return { service, requests, run, createInteraction };
};

describe('ReportQuestionsService', () => {
  describe('plain answer', () => {
    it('returns the trimmed text of the model_output steps with orderList and error null', async () => {
      const { service, requests } = setup([{ steps: [THOUGHT, text('  Найперше замовте мус.\n\nДругий абзац  \n')] }]);

      const response = await service.ask({ question: 'Що замовити?' }, NOW);

      expect(response).toEqual({ answer: 'Найперше замовте мус.\n\nДругий абзац', orderList: null, error: null });
      expect(requests).toHaveLength(1);
    });

    it('takes the text of every model_output step', async () => {
      const { service } = setup([{ steps: [text('Перша частина.'), THOUGHT, text('Друга частина.')] }]);

      const response = await service.ask({ question: 'q' }, NOW);

      expect(response.answer).toContain('Перша частина.');
      expect(response.answer).toContain('Друга частина.');
    });

    it('sends the question as a user_input text step with all tools and a system instruction', async () => {
      const { service, requests } = setup([{ steps: [text('ok')] }]);

      await service.ask({ question: 'Скільки продали вчора?' }, NOW);

      expect(requests[0].input).toEqual([userInput('Скільки продали вчора?')]);
      expect(requests[0].tools).toEqual(AI_TOOL_DEFINITIONS);
      expect(typeof requests[0].systemInstruction).toBe('string');
      expect(requests[0].systemInstruction.length).toBeGreaterThan(0);
    });

    it('AC-34: the system instruction carries the Kyiv date for the given instant', async () => {
      const { service, requests } = setup([{ steps: [text('ok')] }]);

      await service.ask({ question: 'q' }, NOW);

      expect(requests[0].systemInstruction).toContain('2026-12-03');
      expect(requests[0].systemInstruction).not.toContain('2026-12-02');
    });

    it('AC-19: history becomes user_input / model_output text steps, in order, before the question', async () => {
      const { service, requests } = setup([{ steps: [text('ok')] }]);

      await service.ask(
        {
          question: 'а тільки Kallos?',
          history: [
            { question: 'Що замовити?', answer: 'Мус Kallos' },
            { question: 'А на тиждень?', answer: 'Три штуки' },
          ],
        },
        NOW,
      );

      expect(requests[0].input).toEqual([
        userInput('Що замовити?'),
        text('Мус Kallos'),
        userInput('А на тиждень?'),
        text('Три штуки'),
        userInput('а тільки Kallos?'),
      ]);
    });
  });

  describe('tool rounds', () => {
    it('appends all received steps unchanged, then one function_result per call, and asks again', async () => {
      const calls = [call('c1', 'order_list', { days: 7 }), call('c2', 'products', { query: 'мус' })];
      const first = [THOUGHT, ...calls];
      const { service, requests, run } = setup(
        [{ steps: first }, { steps: [text('Готово')] }],
        [okOutcome([{ name: 'Мус', order: 3 }]), okOutcome([{ name: 'Мус Kallos' }])],
      );

      const response = await service.ask({ question: 'Що замовити?' }, NOW);

      expect(run).toHaveBeenCalledTimes(2);
      expect(run).toHaveBeenNthCalledWith(1, 'order_list', { days: 7 }, NOW);
      expect(run).toHaveBeenNthCalledWith(2, 'products', { query: 'мус' }, NOW);
      expect(requests).toHaveLength(2);
      expect(requests[1].input).toEqual([
        userInput('Що замовити?'),
        ...first,
        {
          type: 'function_result',
          call_id: 'c1',
          name: 'order_list',
          result: JSON.stringify({ total: 1, rows: [{ name: 'Мус', order: 3 }] }),
        },
        {
          type: 'function_result',
          call_id: 'c2',
          name: 'products',
          result: JSON.stringify({ total: 1, rows: [{ name: 'Мус Kallos' }] }),
        },
      ]);
      expect(response.answer).toBe('Готово');
    });

    it('marks a failed tool as is_error true with the explanation in the JSON result', async () => {
      const { service, requests } = setup(
        [{ steps: [call('c1', 'order_list', { days: 91 })] }, { steps: [text('Вибачте')] }],
        [{ ok: false, error: 'days must be an integer from 1 to 90' }],
      );

      await service.ask({ question: 'q' }, NOW);

      const result = (requests[1].input as Record<string, unknown>[]).find((step) => step.type === 'function_result');
      expect(result).toMatchObject({ call_id: 'c1', name: 'order_list', is_error: true });
      expect(() => JSON.parse(result?.result as string)).not.toThrow();
      expect(result?.result).toContain('days must be an integer from 1 to 90');
    });

    it('does not set is_error for a successful tool', async () => {
      const { service, requests } = setup([{ steps: [call('c1', 'products')] }, { steps: [text('ok')] }]);

      await service.ask({ question: 'q' }, NOW);

      const result = (requests[1].input as Record<string, unknown>[]).find((step) => step.type === 'function_result');
      expect(result?.is_error).not.toBe(true);
    });

    it('allows 5 rounds with calls and takes the answer from the 6th response', async () => {
      const rounds = [1, 2, 3, 4, 5].map((n) => ({ steps: [call(`c${n}`, 'products')] }));
      const { service, createInteraction, run } = setup([...rounds, { steps: [text('Нарешті')] }]);

      const response = await service.ask({ question: 'q' }, NOW);

      expect(createInteraction).toHaveBeenCalledTimes(6);
      expect(run).toHaveBeenCalledTimes(5);
      expect(response).toEqual({ answer: 'Нарешті', orderList: null, error: null });
    });

    it('AC-27: a 6th response that still asks for data gives the "could not answer" text and no 7th request', async () => {
      const rounds = [1, 2, 3, 4, 5, 6].map((n) => ({ steps: [call(`c${n}`, 'products')] }));
      const { service, createInteraction, run } = setup(rounds);

      const response = await service.ask({ question: 'q' }, NOW);

      expect(createInteraction).toHaveBeenCalledTimes(6);
      expect(run).toHaveBeenCalledTimes(5);
      expect(response).toEqual({ answer: null, orderList: null, error: FAILED });
    });

    it('sends every request of one question with the same AbortSignal', async () => {
      const { service, requests } = setup([
        { steps: [call('c1', 'products')] },
        { steps: [call('c2', 'products')] },
        { steps: [text('ok')] },
      ]);

      await service.ask({ question: 'q' }, NOW);

      expect(requests).toHaveLength(3);
      expect(requests[0].signal).toBeInstanceOf(AbortSignal);
      expect(requests[1].signal).toBe(requests[0].signal);
      expect(requests[2].signal).toBe(requests[0].signal);
    });

    it('uses a new AbortSignal for the next question', async () => {
      const { service, requests } = setup([{ steps: [text('a')] }, { steps: [text('b')] }]);

      await service.ask({ question: 'q1' }, NOW);
      await service.ask({ question: 'q2' }, NOW);

      expect(requests[1].signal).not.toBe(requests[0].signal);
    });
  });

  describe('AC-27: no text', () => {
    it.each([
      ['no steps', []],
      ['only a thought', [THOUGHT]],
      ['empty text', [text('')]],
      ['whitespace-only text', [text('  \n ')]],
    ])('gives the "could not answer" text for %s', async (_label, steps) => {
      const { service } = setup([{ steps }]);

      const response = await service.ask({ question: 'q' }, NOW);

      expect(response).toEqual({ answer: null, orderList: null, error: FAILED });
    });
  });

  describe('AC-33: orderList in the response', () => {
    it('returns the order list the model asked for together with the answer', async () => {
      const { service } = setup(
        [{ steps: [call('c1', 'order_list', { days: 7 })] }, { steps: [text('Три штуки')] }],
        [okOutcome(undefined, LIST)],
      );

      const response = await service.ask({ question: 'на тиждень?' }, NOW);

      expect(response).toEqual({ answer: 'Три штуки', orderList: LIST, error: null });
    });

    it('returns the last list when the model asked for several', async () => {
      const second: OrderList = { ...LIST, days: 14, brand: null };
      const { service } = setup(
        [
          { steps: [call('c1', 'order_list', { days: 7 })] },
          { steps: [call('c2', 'order_list', { days: 14 })] },
          { steps: [text('ok')] },
        ],
        [okOutcome(undefined, LIST), okOutcome(undefined, second)],
      );

      const response = await service.ask({ question: 'q' }, NOW);

      expect(response.orderList).toEqual(second);
    });

    it('keeps the list when a later tool call has none', async () => {
      const { service } = setup(
        [{ steps: [call('c1', 'order_list')] }, { steps: [call('c2', 'products')] }, { steps: [text('ok')] }],
        [okOutcome(undefined, LIST), okOutcome()],
      );

      const response = await service.ask({ question: 'q' }, NOW);

      expect(response.orderList).toEqual(LIST);
    });

    it('returns the list together with the error when Gemini fails after order_list', async () => {
      const { service } = setup(
        [{ steps: [call('c1', 'order_list')] }, new GeminiError('AI_UNAVAILABLE')],
        [okOutcome(undefined, LIST)],
      );

      const response = await service.ask({ question: 'q' }, NOW);

      expect(response).toEqual({ answer: null, orderList: LIST, error: AI_TEXT.unavailable });
    });

    it('returns the list together with the AC-27 text when the final answer is empty', async () => {
      const { service } = setup(
        [{ steps: [call('c1', 'order_list')] }, { steps: [text('')] }],
        [okOutcome(undefined, LIST)],
      );

      const response = await service.ask({ question: 'q' }, NOW);

      expect(response).toEqual({ answer: null, orderList: LIST, error: FAILED });
    });

    it('does not return a list when order_list failed', async () => {
      const { service } = setup(
        [{ steps: [call('c1', 'order_list', { days: 0 })] }, { steps: [text('Не вийшло')] }],
        [{ ok: false, error: 'days must be an integer from 1 to 90' }],
      );

      const response = await service.ask({ question: 'q' }, NOW);

      expect(response.orderList).toBeNull();
    });
  });

  describe('errors', () => {
    it.each([
      ['AI_NOT_CONFIGURED', AI_TEXT.notConfigured],
      ['AI_KEY_REJECTED', AI_TEXT.keyRejected],
      ['AI_RATE_LIMITED', AI_TEXT.rateLimited],
      ['AI_UNAVAILABLE', AI_TEXT.unavailable],
      ['AI_REQUEST_REJECTED', AI_TEXT.requestRejected],
    ] as const)('turns GeminiError (%s) into error with a normal result', async (code, message) => {
      const { service } = setup([new GeminiError(code)]);

      const response = await service.ask({ question: 'q' }, NOW);

      expect(response).toEqual({ answer: null, orderList: null, error: message });
    });

    it('lets any other exception through as a real failure', async () => {
      const { service } = setup([new TypeError('boom')]);

      await expect(service.ask({ question: 'q' }, NOW)).rejects.toThrow('boom');
    });

    it('lets an unexpected tool exception through as a real failure', async () => {
      const { service, run } = setup([{ steps: [call('c1', 'products')] }]);
      run.mockRejectedValueOnce(new Error('db down'));

      await expect(service.ask({ question: 'q' }, NOW)).rejects.toThrow('db down');
    });

    it('always has exactly one of answer and error', async () => {
      const cases: Reply[][] = [[{ steps: [text('ok')] }], [{ steps: [] }], [new GeminiError('AI_RATE_LIMITED')]];
      for (const replies of cases) {
        const response = await setup(replies).service.ask({ question: 'q' }, NOW);
        expect((response.answer === null) !== (response.error === null)).toBe(true);
      }
    });
  });

  describe('explainOrderList', () => {
    const explain = (
      replies: Reply[],
      outcome: ToolOutcome = okOutcome([{ name: 'Мус для волосся', sku: 'KL-101', order: 10 }], LIST),
    ) => setup(replies, [outcome]);

    it('AC-15: runs order_list for 14 days and puts its result in the one request, without tools', async () => {
      const { service, requests, run, createInteraction } = explain([{ steps: [text('Замовте мус')] }]);

      const response = await service.ask({ question: 'Що замовити?', explainOrderList: true }, NOW);

      expect(run).toHaveBeenCalledTimes(1);
      expect(run).toHaveBeenCalledWith('order_list', { days: 14 }, NOW);
      expect(createInteraction).toHaveBeenCalledTimes(1);
      expect(requests[0].tools).toEqual([]);
      const sent = JSON.stringify(requests[0].input);
      expect(sent).toContain('KL-101');
      expect(sent).toContain('Мус для волосся');
      // Without this the model reads `sold` as sales for the 14 days the order covers.
      expect(sent).toContain('sold — продано за останні 30 днів');
      expect(response).toEqual({ answer: 'Замовте мус', orderList: null, error: null });
    });

    it('does not send the sum or total of the order list from the table response', async () => {
      const { service, requests } = explain([{ steps: [text('ok')] }]);

      await service.ask({ question: 'Що замовити?', explainOrderList: true }, NOW);

      const sent = JSON.stringify(requests[0].input);
      expect(sent).not.toContain('360.00');
    });

    it('AC-16: an empty answer gives the AI_EXPLAIN_FAILED error', async () => {
      const { service } = explain([{ steps: [text('  ')] }]);

      const response = await service.ask({ question: 'Що замовити?', explainOrderList: true }, NOW);

      expect(response).toEqual({ answer: null, orderList: null, error: FAILED_EXPLAIN });
    });

    it('AC-16: a Gemini error shows its own message, with orderList null', async () => {
      const { service } = explain([new GeminiError('AI_NOT_CONFIGURED')]);

      const response = await service.ask({ question: 'Що замовити?', explainOrderList: true }, NOW);

      expect(response).toEqual({ answer: null, orderList: null, error: AI_TEXT.notConfigured });
    });

    it('sends history before the order list data', async () => {
      const { service, requests } = explain([{ steps: [text('ok')] }]);

      await service.ask(
        { question: 'Що замовити?', explainOrderList: true, history: [{ question: 'Привіт', answer: 'Вітаю' }] },
        NOW,
      );

      const input = requests[0].input as Record<string, unknown>[];
      expect(input.slice(0, 2)).toEqual([userInput('Привіт'), text('Вітаю')]);
    });
  });

  describe('AC-35: fallback model', () => {
    // Assumed: GeminiClient has `models: string[]` (tried in order) and createInteraction takes `model`;
    // GeminiError(message, { fallbackMayHelp: true }) exposes `fallbackMayHelp`.
    const overloaded = () => new GeminiError('AI_UNAVAILABLE', { fallbackMayHelp: true });
    const limited = () => new GeminiError('AI_RATE_LIMITED', { fallbackMayHelp: true });

    it('AC-35: the first request goes to the primary model', async () => {
      const { service, requests } = setup([{ steps: [text('ok')] }]);

      await service.ask({ question: 'q' }, NOW);

      expect(requests).toHaveLength(1);
      expect((requests[0] as { model?: string }).model).toBe(PRIMARY);
    });

    it.each([
      ['5xx', overloaded],
      ['429', limited],
    ])('AC-35: a %s in the first round gives the fallback answer without an error', async (_name, makeError) => {
      const { service, requests } = setup([makeError(), { steps: [text('Відповідь запасної')] }]);

      const response = await service.ask({ question: 'q' }, NOW);

      expect(response).toEqual({ answer: 'Відповідь запасної', orderList: null, error: null });
      expect(requests.map((r) => (r as { model?: string }).model)).toEqual([PRIMARY, FALLBACK]);
    });

    it('AC-35: a failure in a later round restarts on the fallback with no steps of the primary', async () => {
      const { service, requests } = setup([
        { steps: [THOUGHT, call('c1', 'products')] },
        overloaded(),
        { steps: [text('Готово')] },
      ]);

      const response = await service.ask({ question: 'Що є?' }, NOW);

      expect(response).toEqual({ answer: 'Готово', orderList: null, error: null });
      expect(requests).toHaveLength(3);
      expect((requests[2] as { model?: string }).model).toBe(FALLBACK);
      expect(requests[2].input).toEqual([userInput('Що є?')]);
      expect(JSON.stringify(requests[2].input)).not.toContain('sig-1');
      expect(JSON.stringify(requests[2].input)).not.toContain('function_call');
    });

    it('AC-35: the fallback request keeps history and carries tools and the system instruction', async () => {
      const { service, requests } = setup([overloaded(), { steps: [text('ok')] }]);

      await service.ask({ question: 'q2', history: [{ question: 'q1', answer: 'a1' }] }, NOW);

      expect(requests[1].input).toEqual([userInput('q1'), text('a1'), userInput('q2')]);
      expect(requests[1].tools).toEqual(AI_TOOL_DEFINITIONS);
      expect(requests[1].systemInstruction).toBe(requests[0].systemInstruction);
    });

    it('AC-35: the fallback runs its own tool rounds', async () => {
      const { service, requests, run } = setup([
        overloaded(),
        { steps: [call('c1', 'products')] },
        { steps: [text('Є мус')] },
      ]);

      const response = await service.ask({ question: 'q' }, NOW);

      expect(response.answer).toBe('Є мус');
      expect(run).toHaveBeenCalledTimes(1);
      expect(requests.map((r) => (r as { model?: string }).model)).toEqual([PRIMARY, FALLBACK, FALLBACK]);
    });

    it('AC-35: both models failing shows the error of the fallback', async () => {
      const { service, createInteraction } = setup([
        limited(),
        new GeminiError('AI_UNAVAILABLE', { fallbackMayHelp: true }),
      ]);

      const response = await service.ask({ question: 'q' }, NOW);

      expect(response).toEqual({ answer: null, orderList: null, error: AI_TEXT.unavailable });
      expect(createInteraction).toHaveBeenCalledTimes(2);
    });

    it('AC-35: a 4xx from the fallback after an overloaded primary shows the fallback message', async () => {
      const { service } = setup([overloaded(), new GeminiError('AI_REQUEST_REJECTED')]);

      const response = await service.ask({ question: 'q' }, NOW);

      expect(response).toEqual({ answer: null, orderList: null, error: AI_TEXT.requestRejected });
    });

    it('does not try the fallback after a timeout or network failure (flag not set)', async () => {
      const { service, createInteraction } = setup([new GeminiError('AI_UNAVAILABLE')]);

      const response = await service.ask({ question: 'q' }, NOW);

      expect(response.error).toEqual(AI_TEXT.unavailable);
      expect(createInteraction).toHaveBeenCalledTimes(1);
    });

    it('does not try the fallback after another 4xx (flag not set)', async () => {
      const { service, createInteraction } = setup([new GeminiError('AI_REQUEST_REJECTED')]);

      const response = await service.ask({ question: 'q' }, NOW);

      expect(response.error).toEqual(AI_TEXT.requestRejected);
      expect(createInteraction).toHaveBeenCalledTimes(1);
    });

    it('does not try a second model when only one is configured', async () => {
      const { service, createInteraction } = setup([overloaded()], [], [FALLBACK]);

      const response = await service.ask({ question: 'q' }, NOW);

      expect(response).toEqual({ answer: null, orderList: null, error: AI_TEXT.unavailable });
      expect(createInteraction).toHaveBeenCalledTimes(1);
      expect((createInteraction.mock.calls[0][0] as { model?: string }).model).toBe(FALLBACK);
    });

    it('AC-35: both models use the same AbortSignal', async () => {
      const { service, requests } = setup([overloaded(), { steps: [text('ok')] }]);

      await service.ask({ question: 'q' }, NOW);

      expect(requests[0].signal).toBeInstanceOf(AbortSignal);
      expect(requests[1].signal).toBe(requests[0].signal);
    });

    describe('AC-33 with AC-35: orderList after a fallback', () => {
      const LIST_B: OrderList = { ...LIST, days: 14, brand: 'Other', total: '720.00' };
      const primaryAsksForList = () => ({ steps: [call('c1', 'order_list')] });

      it('AC-33: the fallback fails without asking for a list: the primary list and the fallback error are returned', async () => {
        const { service } = setup(
          [primaryAsksForList(), overloaded(), new GeminiError('AI_RATE_LIMITED', { fallbackMayHelp: true })],
          [okOutcome([{ name: 'Мус' }], LIST)],
        );

        const response = await service.ask({ question: 'q' }, NOW);

        expect(response).toEqual({ answer: null, orderList: LIST, error: AI_TEXT.rateLimited });
      });

      it('AC-33: the fallback answers without asking for a list: orderList is null', async () => {
        const { service } = setup(
          [primaryAsksForList(), overloaded(), { steps: [text('Відповідь без списку')] }],
          [okOutcome([{ name: 'Мус' }], LIST)],
        );

        const response = await service.ask({ question: 'q' }, NOW);

        expect(response).toEqual({ answer: 'Відповідь без списку', orderList: null, error: null });
      });

      it('AC-33: the fallback asks for its own list and then fails: its own list is returned', async () => {
        const { service } = setup(
          [
            primaryAsksForList(),
            overloaded(),
            { steps: [call('c2', 'order_list')] },
            new GeminiError('AI_UNAVAILABLE'),
          ],
          [okOutcome([{ name: 'Мус' }], LIST), okOutcome([{ name: 'Мус' }], LIST_B)],
        );

        const response = await service.ask({ question: 'q' }, NOW);

        expect(response).toEqual({ answer: null, orderList: LIST_B, error: AI_TEXT.unavailable });
      });
    });

    it('AC-35: explainOrderList falls back to the second model with the same request', async () => {
      const { service, requests, run } = setup(
        [overloaded(), { steps: [text('Замовте мус')] }],
        [okOutcome([{ name: 'Мус', sku: 'KL-101', order: 10 }], LIST)],
      );

      const response = await service.ask({ question: 'Що замовити?', explainOrderList: true }, NOW);

      expect(response).toEqual({ answer: 'Замовте мус', orderList: null, error: null });
      expect(run).toHaveBeenCalledTimes(1);
      expect(requests.map((r) => (r as { model?: string }).model)).toEqual([PRIMARY, FALLBACK]);
      expect(requests[1].tools).toEqual([]);
      expect(requests[1].input).toEqual(requests[0].input);
      expect(requests[1].signal).toBe(requests[0].signal);
    });

    it('AC-35: explainOrderList with both models down shows the fallback error', async () => {
      const { service, createInteraction } = setup([limited(), overloaded()], [okOutcome([{ name: 'Мус' }], LIST)]);

      const response = await service.ask({ question: 'Що замовити?', explainOrderList: true }, NOW);

      expect(response).toEqual({ answer: null, orderList: null, error: AI_TEXT.unavailable });
      expect(createInteraction).toHaveBeenCalledTimes(2);
    });

    it('explainOrderList does not fall back after a timeout (flag not set)', async () => {
      const { service, createInteraction } = setup(
        [new GeminiError('AI_UNAVAILABLE')],
        [okOutcome([{ name: 'Мус' }], LIST)],
      );

      await service.ask({ question: 'Що замовити?', explainOrderList: true }, NOW);

      expect(createInteraction).toHaveBeenCalledTimes(1);
    });
  });

  describe('language (AC-25)', () => {
    const LANG_QUESTION = 'q';

    it('AC-25: uk reaches the instruction of a normal answer', async () => {
      const { service, requests } = setup([{ steps: [text('ok')] }]);

      await service.ask({ question: LANG_QUESTION, language: 'uk' }, NOW);

      expect(requests[0].systemInstruction).toBe(buildSystemInstruction(NOW, 'uk'));
    });

    it('AC-25: en reaches the instruction of a normal answer', async () => {
      const { service, requests } = setup([{ steps: [text('ok')] }]);

      await service.ask({ question: LANG_QUESTION, language: 'en' }, NOW);

      expect(requests[0].systemInstruction).toBe(buildSystemInstruction(NOW, 'en'));
      expect(requests[0].systemInstruction).not.toBe(buildSystemInstruction(NOW, 'uk'));
    });

    it('AC-25: a missing language means English', async () => {
      const { service, requests } = setup([{ steps: [text('ok')] }]);

      await service.ask({ question: LANG_QUESTION }, NOW);

      expect(requests[0].systemInstruction).toBe(buildSystemInstruction(NOW, 'en'));
    });

    it('AC-25: the language reaches the instruction of every tool round', async () => {
      const { service, requests } = setup([{ steps: [call('c1', 'order_list')] }, { steps: [text('ok')] }]);

      await service.ask({ question: LANG_QUESTION, language: 'uk' }, NOW);

      expect(requests.map((request) => request.systemInstruction)).toEqual([
        buildSystemInstruction(NOW, 'uk'),
        buildSystemInstruction(NOW, 'uk'),
      ]);
    });

    it.each([
      ['uk', 'uk'],
      ['en', 'en'],
      [undefined, 'en'],
    ] as const)('AC-25: explain mode with language %s uses the %s instruction', async (language, used) => {
      const { service, requests } = setup([{ steps: [text('ok')] }], [okOutcome([{ name: 'Мус' }], LIST)]);

      await service.ask({ question: 'Що замовити?', explainOrderList: true, language }, NOW);

      expect(requests[0].systemInstruction).toBe(buildSystemInstruction(NOW, used));
    });

    it('AC-25: the explain prompt is unchanged in English mode', async () => {
      const { service, requests } = setup([{ steps: [text('ok')] }], [okOutcome([{ name: 'Мус' }], LIST)]);

      await service.ask({ question: 'What to order?', explainOrderList: true, language: 'en' }, NOW);

      const sent = JSON.stringify(requests[0].input);
      expect(sent).toContain('CRM уже порахувала замовлення із запасом на 14 днів');
      expect(sent).toContain('sold — продано за останні 30 днів');
    });

    it('AC-25: a failed answer has the code AI_ANSWER_FAILED', async () => {
      const { service } = setup([{ steps: [text('')] }]);

      const response = await service.ask({ question: LANG_QUESTION, language: 'en' }, NOW);

      expect(response.error).toEqual(FAILED);
    });
  });
});
