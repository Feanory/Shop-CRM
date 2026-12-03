import { Inject, Injectable } from '@nestjs/common';
import type { AskQuestionRequest, AskQuestionResponse, OrderList } from '@crm/shared';
import { AI_TOOL_DEFINITIONS, AiToolsService } from './ai-tools.js';
import { GEMINI_CLIENT } from './gemini-client.js';
import type { GeminiClient } from './gemini-client.js';
import { GeminiError } from './gemini-errors.js';
import { answerText, historyInput, textStep, toFunctionResult } from './interaction-steps.js';
import type { Step } from './interaction-steps.js';
import { buildSystemInstruction } from './system-instruction.js';

const MAX_TOOL_ROUNDS = 5;
const QUESTION_TIMEOUT_MS = 60_000;
const EXPLAIN_DAYS = 14;
const FAILED = 'AI не зміг відповісти. Спробуйте сформулювати питання інакше';
const FAILED_EXPLAIN = 'AI не зміг пояснити список';

/** Only a GeminiError becomes the `error` field; anything else is a bug and propagates. */
const failedWith = (error: unknown, orderList: OrderList | null): AskQuestionResponse => {
  if (error instanceof GeminiError) {
    return { answer: null, orderList, error: error.message };
  }
  throw error;
};

@Injectable()
export class ReportQuestionsService {
  constructor(
    private readonly tools: AiToolsService,
    @Inject(GEMINI_CLIENT) private readonly client: GeminiClient,
  ) {}

  async ask(request: AskQuestionRequest, now: Date = new Date()): Promise<AskQuestionResponse> {
    const signal = AbortSignal.timeout(QUESTION_TIMEOUT_MS);
    if (request.explainOrderList) {
      return this.explain(request, now, signal);
    }
    let orderList: OrderList | null = null;
    try {
      const input: Step[] = [...historyInput(request), textStep('user_input', request.question)];
      const systemInstruction = buildSystemInstruction(now);
      for (let round = 0; round <= MAX_TOOL_ROUNDS; round += 1) {
        const { steps } = await this.client.createInteraction({
          input,
          tools: AI_TOOL_DEFINITIONS,
          systemInstruction,
          signal,
        });
        const calls = (steps as Step[]).filter((step) => step.type === 'function_call');
        if (calls.length === 0) {
          const answer = answerText(steps as Step[]);
          if (answer === '') {
            return { answer: null, orderList, error: FAILED };
          }
          return { answer, orderList, error: null };
        }
        if (round === MAX_TOOL_ROUNDS) {
          break;
        }
        input.push(...(steps as Step[]));
        for (const call of calls) {
          const outcome = await this.tools.run(call.name as string, call.arguments, now);
          if (outcome.ok && outcome.orderList) {
            orderList = outcome.orderList;
          }
          input.push(toFunctionResult(call, outcome));
        }
      }
      return { answer: null, orderList, error: FAILED };
    } catch (error) {
      return failedWith(error, orderList);
    }
  }

  /** The "What to order?" button: the order_list tool result goes into one request, no tools. */
  private async explain(request: AskQuestionRequest, now: Date, signal: AbortSignal): Promise<AskQuestionResponse> {
    const outcome = await this.tools.run('order_list', { days: EXPLAIN_DAYS }, now);
    if (!outcome.ok) {
      return { answer: null, orderList: null, error: FAILED_EXPLAIN };
    }
    const prompt = [
      request.question,
      `CRM уже порахувала замовлення із запасом на ${EXPLAIN_DAYS} днів, і власник бачить його в таблиці. Коротко поясни, що замовити найперше і чому.`,
      'Поля: stock — залишок, sold — продано за останні 30 днів, order — скільки замовити.',
      JSON.stringify(outcome.result),
    ].join('\n\n');
    try {
      const { steps } = await this.client.createInteraction({
        input: [...historyInput(request), textStep('user_input', prompt)],
        tools: [],
        systemInstruction: buildSystemInstruction(now),
        signal,
      });
      const answer = answerText(steps as Step[]);
      if (answer === '') {
        return { answer: null, orderList: null, error: FAILED_EXPLAIN };
      }
      return { answer, orderList: null, error: null };
    } catch (error) {
      return failedWith(error, null);
    }
  }
}
