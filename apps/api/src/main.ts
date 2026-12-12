import 'reflect-metadata';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ErrorReporter } from './error-tracking/error-reporter.js';
import { registerCrashHandlers } from './error-tracking/process-handlers.js';
import { envelopeTextParser } from './error-tracking/envelope.controller.js';
import { recognizeBodyErrors, recognizeBodyParser } from './receipts/invoice-recognition/recognize-body.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  registerCrashHandlers(process, app.get(ErrorReporter), new Logger('Crash'));
  app.setGlobalPrefix('api');
  app.use('/api/errors/envelope', envelopeTextParser);
  app.use('/api/receipts/recognize', recognizeBodyParser, recognizeBodyErrors);
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  console.log(`API on http://localhost:${port}/api`);
}

await bootstrap();
