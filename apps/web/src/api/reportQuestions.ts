import type { AskQuestionRequest, AskQuestionResponse } from '@crm/shared';
import { request } from './request';

/** Sends a question about the store to the AI; the API answers with text and maybe an order list. */
export const askQuestion = (body: AskQuestionRequest): Promise<AskQuestionResponse> =>
  request('/report-questions', { method: 'POST', body: JSON.stringify(body) });
