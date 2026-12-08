import type { ErrorReporter } from './error-reporter.js';

interface ProcessLike {
  on(event: 'unhandledRejection' | 'uncaughtException', handler: (reason: unknown) => unknown): unknown;
  exit(code?: number): unknown;
}

interface ErrorLogger {
  error(message: string, stack?: string): void;
}

const FLUSH_MS = 2000;

const describeFailure = (reason: unknown): string => {
  if (reason instanceof Error) {
    return reason.stack ?? reason.message;
  }
  return String(reason);
};

/** On a crash: log the stack, report, give the report up to 2 s to leave, then exit with 1. */
export const registerCrashHandlers = (processLike: ProcessLike, reporter: ErrorReporter, logger: ErrorLogger): void => {
  const handleCrash = async (reason: unknown) => {
    try {
      logger.error(describeFailure(reason));
    } catch {
      // Keep going: the exit below must still happen.
    }
    try {
      reporter.report(reason, {});
      await reporter.flush(FLUSH_MS);
    } catch {
      // Same: a broken reporter must not keep a crashed process alive.
    }
    processLike.exit(1);
  };
  processLike.on('unhandledRejection', handleCrash);
  processLike.on('uncaughtException', handleCrash);
};
