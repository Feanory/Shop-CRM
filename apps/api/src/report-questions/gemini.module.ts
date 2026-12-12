import { Logger, Module } from '@nestjs/common';
import { readGeminiConfig } from './gemini-config.js';
import { createGeminiClient, GEMINI_CLIENT } from './gemini-client.js';

/** The shared Gemini client; its own module so features can use it without importing each other. */
@Module({
  providers: [
    {
      // A factory, so the env is read after ConfigModule has loaded .env.
      provide: GEMINI_CLIENT,
      useFactory: () => {
        const logger = new Logger('Gemini');
        const config = readGeminiConfig(process.env, logger);
        return createGeminiClient({ config, fetch, logger });
      },
    },
  ],
  exports: [GEMINI_CLIENT],
})
export class GeminiModule {}
