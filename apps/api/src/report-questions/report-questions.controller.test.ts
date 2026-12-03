import { describe, expect, it, vi } from 'vitest';
import { ReportQuestionsController } from './report-questions.controller.js';
import type { ReportQuestionsService } from './report-questions.service.js';

describe('ReportQuestionsController', () => {
  it('passes the request body to the service and returns its answer unchanged', async () => {
    const response = { answer: 'Замовте мус', orderList: null, error: null };
    const service = { ask: vi.fn().mockResolvedValue(response) };
    const controller = new ReportQuestionsController(service as unknown as ReportQuestionsService);
    const body = { question: 'Що замовити?', history: [], explainOrderList: false };

    const result = await controller.ask(body);

    expect(service.ask).toHaveBeenCalledWith(body);
    expect(result).toBe(response);
  });
});
