import { beforeEach, describe, expect, it, vi } from 'vitest';
import { askQuestion } from './reportQuestions';
import { request } from './request';

vi.mock('./request', () => ({ request: vi.fn() }));

beforeEach(() => {
  vi.mocked(request).mockReset();
});

describe('reportQuestions api', () => {
  it('askQuestion posts the body to /report-questions and returns the response', async () => {
    const response = { answer: 'Так', orderList: null, error: null };
    vi.mocked(request).mockResolvedValue(response);
    const body = { question: 'Що замовити?', history: [{ question: 'a', answer: 'b' }], explainOrderList: true };

    const result = await askQuestion(body);

    expect(request).toHaveBeenCalledWith('/report-questions', { method: 'POST', body: JSON.stringify(body) });
    expect(result).toEqual(response);
  });
});
