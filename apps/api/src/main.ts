import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './app-setup.js';
import { ErrorReporter } from './error-tracking/error-reporter.js';
import { registerCrashHandlers } from './error-tracking/process-handlers.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  registerCrashHandlers(process, app.get(ErrorReporter), new Logger('Crash'));
  configureApp(app);
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  console.log(`API on http://localhost:${port}/api`);
}

await bootstrap();
