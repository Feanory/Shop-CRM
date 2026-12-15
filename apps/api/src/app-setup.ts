import type { INestApplication } from '@nestjs/common';
import { createValidationPipe } from './common/validation-errors.js';
import { envelopeTextParser } from './error-tracking/envelope.controller.js';
import { recognizeBodyErrors, recognizeBodyParser } from './receipts/invoice-recognition/recognize-body.js';

export const configureApp = (app: INestApplication): void => {
  app.setGlobalPrefix('api');
  app.use('/api/errors/envelope', envelopeTextParser);
  app.use('/api/receipts/recognize', recognizeBodyParser, recognizeBodyErrors);
  app.useGlobalPipes(createValidationPipe());
};
