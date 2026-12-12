import { Body, Controller, HttpCode, Inject, NotFoundException, Param, Post } from '@nestjs/common';
import { createHash, timingSafeEqual } from 'node:crypto';
import { Public, SkipCsrf } from '../auth/auth.decorators.js';
import type { AlertsConfig } from './alerts-config.js';
import { formatAlertMessage, sendTelegramAlert } from './telegram-alerts.js';

export const ALERTS_CONFIG = 'ALERTS_CONFIG';
export const ALERTS_FETCH = 'ALERTS_FETCH';
export const ALERTS_LOG = 'ALERTS_LOG';

// Hashing first gives equal-length buffers, so the compare is constant time for any input length.
const sameSecret = (given: string, expected: string): boolean => {
  const givenHash = createHash('sha256').update(given).digest();
  const expectedHash = createHash('sha256').update(expected).digest();
  return timingSafeEqual(givenHash, expectedHash);
};

@Controller('errors')
export class AlertsController {
  constructor(
    @Inject(ALERTS_CONFIG) private readonly config: AlertsConfig,
    @Inject(ALERTS_FETCH) private readonly fetchFn: typeof fetch,
    @Inject(ALERTS_LOG) private readonly log: (message: string) => void,
  ) {}

  @Public()
  @SkipCsrf()
  @Post('alerts/:secret')
  @HttpCode(200)
  async receive(@Param('secret') secret: string, @Body() body: unknown): Promise<void> {
    if (this.config.secret === '') {
      this.log('Alert rejected: ERROR_ALERT_SECRET is not set');
      throw new NotFoundException();
    }
    if (!sameSecret(secret, this.config.secret)) {
      this.log('Alert rejected: wrong secret');
      throw new NotFoundException();
    }
    if (this.config.telegram === undefined) {
      this.log('Telegram alerts are off');
      return;
    }
    await sendTelegramAlert(this.config.telegram, formatAlertMessage(body), this.fetchFn, this.log);
  }
}
