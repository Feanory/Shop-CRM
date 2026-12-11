import 'reflect-metadata';
import { describe, it, expect } from 'vitest';
import { GEMINI_CLIENT } from './gemini-client.js';
import { ReportQuestionsModule } from './report-questions.module.js';

describe('ReportQuestionsModule', () => {
  it('exports GEMINI_CLIENT so other modules can inject the client', () => {
    const exported: unknown[] = Reflect.getMetadata('exports', ReportQuestionsModule) ?? [];
    expect(exported).toContain(GEMINI_CLIENT);
  });
});
