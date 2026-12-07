import { vi } from 'vitest';
import type { ErrorReporter } from '../error-tracking/error-reporter.js';

/** A stand-in for ErrorReporter: records calls, sends nothing. */
export interface FakeReporter {
  report: ReturnType<typeof vi.fn>;
  warn: ReturnType<typeof vi.fn>;
  flush: ReturnType<typeof vi.fn>;
}

export const createFakeReporter = (): FakeReporter => ({
  report: vi.fn(),
  warn: vi.fn(),
  flush: vi.fn().mockResolvedValue(undefined),
});

export const asReporter = (fake: FakeReporter): ErrorReporter => fake as unknown as ErrorReporter;
