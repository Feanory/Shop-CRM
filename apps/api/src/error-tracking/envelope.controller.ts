import { Body, Controller, HttpCode, Inject, Logger, Post } from '@nestjs/common';
import { text } from 'express';
import { Public } from '../auth/auth.decorators.js';
import { CodedException } from '../common/coded-exception.js';
import type { ErrorTrackingConfig } from './error-tracking-config.js';
import { intakeEnvelope } from './envelope-intake.js';
import { MinuteRateLimiter } from './rate-limit.js';

export const ENVELOPE_CONFIG = 'ENVELOPE_CONFIG';
export const ENVELOPE_FETCH = 'ENVELOPE_FETCH';
export const ENVELOPE_CLOCK = 'ENVELOPE_CLOCK';

const MAX_BODY = '200kb';
const EVENTS_PER_MINUTE = 60;
const FORWARD_TIMEOUT_MS = 5000;

// Mounted in main.ts on /api/errors/envelope only. Any content type, 413 above 200 KB.
export const envelopeTextParser = text({ type: () => true, limit: MAX_BODY });

@Controller('errors')
export class EnvelopeController {
  private readonly logger = new Logger(EnvelopeController.name);
  private readonly limiter: MinuteRateLimiter;

  constructor(
    @Inject(ENVELOPE_CONFIG) private readonly config: ErrorTrackingConfig,
    @Inject(ENVELOPE_FETCH) private readonly fetchFn: typeof fetch,
    @Inject(ENVELOPE_CLOCK) clock: () => number,
  ) {
    this.limiter = new MinuteRateLimiter(EVENTS_PER_MINUTE, clock);
  }

  @Public()
  @Post('envelope')
  @HttpCode(204)
  receive(@Body() rawBody: unknown): void {
    let bodyText = '';
    if (typeof rawBody === 'string') {
      bodyText = rawBody;
    }
    const intake = intakeEnvelope(bodyText, this.config.internalDsn);
    if (!intake.valid) {
      throw new CodedException('ENVELOPE_INVALID');
    }
    if (!this.limiter.tryTake()) {
      throw new CodedException('TOO_MANY_REQUESTS');
    }
    if (!this.config.enabled || intake.body === undefined) {
      return;
    }
    this.forward(intake.body);
  }

  private forward(body: string): void {
    try {
      const request = this.fetchFn(this.config.envelopeUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-sentry-envelope',
          'X-Sentry-Auth': `Sentry sentry_version=7, sentry_client=crm-api/1, sentry_key=${this.config.key}`,
        },
        body,
        signal: AbortSignal.timeout(FORWARD_TIMEOUT_MS),
      });
      request.catch((error: unknown) => this.logFailure(error));
    } catch (error) {
      this.logFailure(error);
    }
  }

  private logFailure(error: unknown): void {
    let message = 'unknown error';
    if (error instanceof Error) {
      message = error.message;
    }
    this.logger.warn(`Forwarding a browser error failed: ${message}`);
  }
}
