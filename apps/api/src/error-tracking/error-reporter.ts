import { createEventEnvelope, createStackParser, exceptionFromError, makeDsn, serializeEnvelope } from '@sentry/core';
import type { DsnComponents, Event } from '@sentry/core';
import type { ErrorTrackingConfig } from './error-tracking-config.js';
import { parseNodeStackLine } from './node-stack-parser.js';
import { shortenPrismaMessage } from './prisma-message.js';
import { scrubText } from './scrub.js';

export interface ErrorContext {
  route?: string;
  section?: string;
  tool?: string;
  user?: { id: string; role?: string };
  kind?: string;
  number?: string;
}

export interface ErrorReporterDeps {
  fetch: typeof fetch;
}

const MAX_PENDING = 20;
const SEND_TIMEOUT_MS = 5000;

const stackParser = createStackParser([90, parseNodeStackLine]);

const toError = (value: unknown): Error => {
  if (value instanceof Error) {
    return value;
  }
  if (typeof value === 'string') {
    return new Error(value);
  }
  return new Error(`Non-error thrown: ${typeof value}`);
};

const scrubDeep = (value: unknown): unknown => {
  if (typeof value === 'string') {
    return scrubText(value);
  }
  if (Array.isArray(value)) {
    return value.map(scrubDeep);
  }
  if (value !== null && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value)) {
      result[key] = scrubDeep(inner);
    }
    return result;
  }
  return value;
};

const toFingerprint = (message: string): string => {
  return message
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

const buildTags = (context: ErrorContext): Record<string, string> => {
  const tags: Record<string, string> = {};
  if (context.route !== undefined) {
    tags.route = context.route;
  }
  if (context.section !== undefined) {
    tags.section = context.section;
  }
  if (context.tool !== undefined) {
    tags.tool = context.tool;
  }
  // GlitchTip keeps only the standard user fields (id, username, email), so the role goes into a tag too.
  if (context.user?.role !== undefined) {
    tags.role = context.user.role;
  }
  return tags;
};

const buildExtra = (context: ErrorContext): Record<string, string> => {
  const extra: Record<string, string> = {};
  if (context.kind !== undefined) {
    extra.kind = context.kind;
  }
  if (context.number !== undefined) {
    extra.number = context.number;
  }
  return extra;
};

export class ErrorReporter {
  private pending = 0;
  private idleWaiters: Array<() => void> = [];
  private readonly dsn: DsnComponents | undefined;

  constructor(
    private readonly config: ErrorTrackingConfig,
    private readonly deps: ErrorReporterDeps,
  ) {
    if (config.enabled) {
      this.dsn = makeDsn(config.internalDsn);
    }
  }

  report(error: unknown, context: ErrorContext): void {
    try {
      this.send(this.buildEvent(error, context, 'error'));
    } catch {
      // Reporting must never break the caller.
    }
  }

  warn(message: string, error: unknown, context: ErrorContext): void {
    try {
      const event = this.buildEvent(error, context, 'warning');
      event.message = scrubText(message);
      event.fingerprint = [toFingerprint(message)];
      this.send(event);
    } catch {
      // Reporting must never break the caller.
    }
  }

  flush(ms: number): Promise<void> {
    if (this.pending === 0) {
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, ms);
      this.idleWaiters.push(() => {
        clearTimeout(timer);
        resolve();
      });
    });
  }

  private buildEvent(error: unknown, context: ErrorContext, level: 'error' | 'warning'): Event {
    const source = toError(error);
    const exception = exceptionFromError(stackParser, source);
    exception.value = shortenPrismaMessage({
      name: source.name,
      message: source.message,
      code: (source as { code?: unknown }).code,
      errorCode: (source as { errorCode?: unknown }).errorCode,
    });

    const tags = buildTags(context);
    const extra = buildExtra(context);

    const event: Event = {
      event_id: crypto.randomUUID().replace(/-/g, ''),
      timestamp: Date.now() / 1000,
      platform: 'node',
      level,
      environment: 'production',
      exception: { values: [exception] },
      tags,
      extra,
    };
    if (this.config.release !== undefined) {
      event.release = this.config.release;
    }

    const scrubbed = scrubDeep(event) as Event;
    if (context.user !== undefined) {
      const user: { id: string; role?: string } = { id: context.user.id };
      if (context.user.role !== undefined) {
        user.role = context.user.role;
      }
      scrubbed.user = user;
    }
    return scrubbed;
  }

  private send(event: Event): void {
    if (!this.config.enabled || this.pending >= MAX_PENDING) {
      return;
    }
    this.pending += 1;

    let finished = false;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      if (finished) {
        return;
      }
      finished = true;
      if (timer !== undefined) {
        clearTimeout(timer);
      }
      this.pending -= 1;
      if (this.pending === 0) {
        const waiters = this.idleWaiters;
        this.idleWaiters = [];
        waiters.forEach((resolve) => resolve());
      }
    };

    try {
      timer = setTimeout(() => {
        controller.abort();
        finish();
      }, SEND_TIMEOUT_MS);
      const serialized = serializeEnvelope(createEventEnvelope(event, this.dsn));
      const body = typeof serialized === 'string' ? serialized : new TextDecoder().decode(serialized);
      const request = this.deps.fetch(this.config.envelopeUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-sentry-envelope',
          'X-Sentry-Auth': `Sentry sentry_version=7, sentry_client=crm-api/1, sentry_key=${this.config.key}`,
        },
        body,
        signal: controller.signal,
      });
      request.then(finish, finish);
    } catch {
      finish();
    }
  }
}
