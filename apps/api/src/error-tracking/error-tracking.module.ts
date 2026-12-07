import { Global, Logger, Module } from '@nestjs/common';
import { readErrorTrackingConfig } from './error-tracking-config.js';
import { ErrorReporter } from './error-reporter.js';

const logger = new Logger('ErrorTracking');

@Global()
@Module({
  providers: [
    {
      provide: ErrorReporter,
      // A factory so the env is read after ConfigModule has loaded .env.
      useFactory: () => {
        const config = readErrorTrackingConfig(process.env, (message) => logger.log(message));
        return new ErrorReporter(config, { fetch: globalThis.fetch });
      },
    },
  ],
  exports: [ErrorReporter],
})
export class ErrorTrackingModule {}
