import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { configureApp } from './app-setup.js';
import { envelopeTextParser } from './error-tracking/envelope.controller.js';
import { recognizeBodyErrors, recognizeBodyParser } from './receipts/invoice-recognition/recognize-body.js';

const fakeApp = () => {
  const app = {
    setGlobalPrefix: vi.fn(),
    use: vi.fn(),
    useGlobalPipes: vi.fn(),
  };
  return { app, asNest: app as unknown as INestApplication };
};

describe('configureApp', () => {
  it('sets the global prefix "api"', () => {
    const { app, asNest } = fakeApp();

    configureApp(asNest);

    expect(app.setGlobalPrefix).toHaveBeenCalledWith('api');
  });

  it('mounts the envelope text parser and the recognize body middleware, as main.ts did', () => {
    const { app, asNest } = fakeApp();

    configureApp(asNest);

    expect(app.use).toHaveBeenCalledWith('/api/errors/envelope', envelopeTextParser);
    expect(app.use).toHaveBeenCalledWith('/api/receipts/recognize', recognizeBodyParser, recognizeBodyErrors);
  });

  it('registers one global ValidationPipe', () => {
    const { app, asNest } = fakeApp();

    configureApp(asNest);

    expect(app.useGlobalPipes).toHaveBeenCalledTimes(1);
    expect(app.useGlobalPipes.mock.calls[0][0]).toBeInstanceOf(ValidationPipe);
  });
});
