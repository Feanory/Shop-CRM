import type { AskQuestionResponse, OrderList } from '@crm/shared';
import { GeminiError } from './gemini-errors.js';

/** The result of one attempt on one model; `retryOnNextModel` is true only when another model may help. */
export interface AttemptResult {
  response: AskQuestionResponse;
  retryOnNextModel: boolean;
}

export const finishedAttempt = (response: AskQuestionResponse): AttemptResult => ({
  response,
  retryOnNextModel: false,
});

/** Only a GeminiError becomes the `error` field; anything else is a bug and propagates. */
export const failedAttempt = (error: unknown, orderList: OrderList | null): AttemptResult => {
  if (error instanceof GeminiError) {
    return {
      response: { answer: null, orderList, error: { code: error.code, message: error.message } },
      retryOnNextModel: error.fallbackMayHelp,
    };
  }
  throw error;
};

/**
 * Runs one whole attempt on the first model, and on the next one only when the error says another
 * model may help (429/5xx). Each attempt starts from the original input, never from the steps of
 * the abandoned one. An order list of an abandoned attempt is shown only if the last attempt
 * gives no answer and no list of its own.
 */
export const onEachModel = async (
  models: string[],
  attempt: (model: string) => Promise<AttemptResult>,
): Promise<AskQuestionResponse> => {
  let abandonedList: OrderList | null = null;
  for (let index = 0; index < models.length; index += 1) {
    const { response, retryOnNextModel } = await attempt(models[index]);
    const hasNext = index < models.length - 1;
    if (retryOnNextModel && hasNext) {
      abandonedList = response.orderList ?? abandonedList;
      continue;
    }
    if (response.answer === null && response.orderList === null) {
      return { ...response, orderList: abandonedList };
    }
    return response;
  }
  throw new Error('GeminiClient has no models');
};
