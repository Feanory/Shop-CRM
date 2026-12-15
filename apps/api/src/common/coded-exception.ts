import { HttpException } from '@nestjs/common';
import type { ApiErrorCode, ApiErrorParams } from '@crm/shared';
import { codedBody } from './api-errors.js';

export class CodedException extends HttpException {
  constructor(code: ApiErrorCode, params?: ApiErrorParams) {
    const body = codedBody(code, params);
    super(body, body.statusCode);
  }
}
