import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { asReporter, createFakeReporter, type FakeReporter } from '../test/fake-reporter.js';
import { ErrorReporter } from './error-reporter.js';
import { readErrorTrackingConfig } from './error-tracking-config.js';
import { registerCrashHandlers } from './process-handlers.js';

type Handler = (value: unknown) => unknown;

/** A process stand-in that records the handlers and every step in order. */
const createProcessLike = (steps: string[]) => {
  const handlers = new Map<string, Handler>();
  const exit = vi.fn((code?: number) => {
    steps.push(`exit:${code}`);
  });
  const on = vi.fn((event: string, handler: Handler) => {
    handlers.set(event, handler);
  });
  return { processLike: { on, exit } as unknown as Parameters<typeof registerCrashHandlers>[0], handlers, exit, on };
};

describe('registerCrashHandlers', () => {
  let steps: string[];
  let reporter: FakeReporter;
  let logger: { error: Mock<(message: string, stack?: string) => void> };

  beforeEach(() => {
    steps = [];
    reporter = createFakeReporter();
    reporter.report.mockImplementation(() => steps.push('report'));
    reporter.flush.mockImplementation(async () => {
      steps.push('flush');
    });
    logger = {
      error: vi.fn<(message: string, stack?: string) => void>(() => {
        steps.push('log');
      }),
    };
  });

  it('listens to unhandledRejection and uncaughtException', () => {
    const { processLike, on } = createProcessLike(steps);

    registerCrashHandlers(processLike, asReporter(reporter), logger);

    const events = on.mock.calls.map((call) => call[0]);
    expect(events).toContain('unhandledRejection');
    expect(events).toContain('uncaughtException');
  });

  it.each(['unhandledRejection', 'uncaughtException'])(
    'AC-7: on %s logs the stack, reports, flushes for up to 2 s, then exits with 1, in that order',
    async (event) => {
      const { processLike, handlers, exit } = createProcessLike(steps);
      registerCrashHandlers(processLike, asReporter(reporter), logger);
      const failure = new Error('background boom');

      await handlers.get(event)?.(failure);
      await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(1));

      expect(logger.error).toHaveBeenCalled();
      const logged = logger.error.mock.calls.flat().map(String).join('\n');
      expect(logged).toContain(failure.stack as string);
      expect(reporter.report).toHaveBeenCalledTimes(1);
      expect(reporter.report.mock.calls[0][0]).toBe(failure);
      expect(reporter.flush).toHaveBeenCalledWith(2000);
      expect(exit).toHaveBeenCalledTimes(1);
      expect(steps).toEqual(['log', 'report', 'flush', 'exit:1']);
    },
  );

  it('AC-7: an unhandled rejection with a non-Error reason is logged and reported too', async () => {
    const { processLike, handlers, exit } = createProcessLike(steps);
    registerCrashHandlers(processLike, asReporter(reporter), logger);

    await handlers.get('unhandledRejection')?.('plain string reason');
    await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(1));

    expect(logger.error.mock.calls.flat().map(String).join('\n')).toContain('plain string reason');
    expect(reporter.report.mock.calls[0][0]).toBe('plain string reason');
  });

  it('AC-7: does not exit before the flush finishes', async () => {
    const { processLike, handlers, exit } = createProcessLike(steps);
    let finishFlush: () => void = () => {};
    reporter.flush.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finishFlush = resolve;
        }),
    );
    registerCrashHandlers(processLike, asReporter(reporter), logger);

    const pending = handlers.get('uncaughtException')?.(new Error('boom'));
    await Promise.resolve();
    await Promise.resolve();
    expect(exit).not.toHaveBeenCalled();

    finishFlush();
    await pending;
    await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(1));
  });

  it('AC-7: still exits with 1 when the reporter throws or the flush fails', async () => {
    const { processLike, handlers, exit } = createProcessLike(steps);
    reporter.report.mockImplementation(() => {
      throw new Error('reporter broke');
    });
    reporter.flush.mockRejectedValue(new Error('flush broke'));
    registerCrashHandlers(processLike, asReporter(reporter), logger);

    await handlers.get('uncaughtException')?.(new Error('boom'));
    await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(1));
  });

  it('AC-24: with tracking off the stack is still logged, nothing is sent and the process still exits with 1', async () => {
    const fetchFn = vi.fn();
    const config = readErrorTrackingConfig({}, () => {});
    const realReporter = new ErrorReporter(config, { fetch: fetchFn as unknown as typeof fetch });
    const { processLike, handlers, exit } = createProcessLike(steps);
    registerCrashHandlers(processLike, realReporter, logger);
    const failure = new Error('background boom');

    await handlers.get('unhandledRejection')?.(failure);
    await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(1));

    expect(logger.error.mock.calls.flat().map(String).join('\n')).toContain(failure.stack as string);
    expect(fetchFn).not.toHaveBeenCalled();
  });
});
