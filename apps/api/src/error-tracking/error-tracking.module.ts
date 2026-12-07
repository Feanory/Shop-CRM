import { Global, Logger, Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { ReportExceptionsFilter } from './report-exceptions.filter.js';
import { readErrorTrackingConfig } from './error-tracking-config.js';
import { ENVELOPE_CLOCK, ENVELOPE_CONFIG, ENVELOPE_FETCH, EnvelopeController } from './envelope.controller.js';
import { ErrorReporter } from './error-reporter.js';
import { readAlertsConfig } from './alerts-config.js';
import { ALERTS_CONFIG, ALERTS_FETCH, ALERTS_LOG, AlertsController } from './alerts.controller.js';

const logger = new Logger('ErrorTracking');

@Global()
@Module({
  controllers: [EnvelopeController, AlertsController],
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
    {
      provide: ALERTS_CONFIG,
      useFactory: () => readAlertsConfig(process.env, (message) => logger.log(message)),
    },
    { provide: ALERTS_FETCH, useValue: globalThis.fetch },
    { provide: ALERTS_LOG, useValue: (message: string) => logger.log(message) },
  ],
  exports: [ErrorReporter],
})
export class ErrorTrackingModule {}
