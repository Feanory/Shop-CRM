import 'reflect-metadata';
import { describe, it, expect } from 'vitest';
import { GEMINI_CLIENT } from './gemini-client.js';
import { GeminiModule } from './gemini.module.js';
import { ReportQuestionsModule } from './report-questions.module.js';
import { ReceiptsModule } from '../receipts/receipts.module.js';

const importsOf = (module: unknown): unknown[] => Reflect.getMetadata('imports', module as object) ?? [];

describe('GeminiModule wiring', () => {
  it('GeminiModule exports GEMINI_CLIENT', () => {
    const exported: unknown[] = Reflect.getMetadata('exports', GeminiModule) ?? [];
    expect(exported).toContain(GEMINI_CLIENT);
  });

  it('ReportQuestionsModule imports GeminiModule', () => {
    expect(importsOf(ReportQuestionsModule)).toContain(GeminiModule);
  });

  it('ReceiptsModule imports GeminiModule', () => {
    expect(importsOf(ReceiptsModule)).toContain(GeminiModule);
  });

  it('ReceiptsModule does not import ReportQuestionsModule (module cycle guard)', () => {
    expect(importsOf(ReceiptsModule)).not.toContain(ReportQuestionsModule);
  });
});
