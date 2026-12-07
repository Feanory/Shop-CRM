import { Global, Logger, Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { ReportExceptionsFilter } from './report-exceptions.filter.js';
import { readErrorTrackingConfig } from './error-tracking-config.js';
import { ENVELOPE_CLOCK, ENVELOPE_CONFIG, ENVELOPE_FETCH, EnvelopeController } from './envelope.controller.js';
import { ErrorReporter } from './error-reporter.js';

const logger = new Logger('ErrorTracking');

@Global()
@Module({
  controllers: [EnvelopeController],
  providers: [
    { provide: APP_FILTER, useClass: ReportExceptionsFilter },
    {
      provide: ErrorReporter,
      // A factory so the env is read after ConfigModule has loaded .env.
      useFactory: () => {
        const config = readErrorTrackingConfig(process.env, (message) => logger.log(message));
        return new ErrorReporter(config, { fetch: globalThis.fetch });
      },
    },
    {
      provide: ENVELOPE_CONFIG,
      // Same variables as the reporter; the line is already logged there.
      useFactory: () => readErrorTrackingConfig(process.env, () => undefined),
    },
    { provide: ENVELOPE_FETCH, useValue: globalThis.fetch },
    { provide: ENVELOPE_CLOCK, useValue: () => Date.now() },
  ],
  exports: [ErrorReporter],
})
export class ErrorTrackingModule {}
