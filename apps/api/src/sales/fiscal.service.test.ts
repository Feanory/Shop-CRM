import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FiscalService } from './fiscal.service.js';

describe('FiscalService', () => {
  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  it('skips fiscalization when Checkbox is not configured', async () => {
    const service = new FiscalService(new ConfigService({}));

    await expect(service.fiscalize({ id: 1 })).resolves.toEqual({ status: 'SKIPPED', fiscalId: null });
  });

  it('throws while the Checkbox integration is not implemented', async () => {
    const service = new FiscalService(new ConfigService({ CHECKBOX_LICENSE_KEY: 'key' }));

    await expect(service.fiscalize({ id: 1 })).rejects.toThrow('not implemented');
  });

  it('skips return fiscalization when Checkbox is not configured', async () => {
    const service = new FiscalService(new ConfigService({}));

    await expect(service.fiscalizeReturn({ id: 1 })).resolves.toEqual({ status: 'SKIPPED', fiscalId: null });
  });

  it('throws on return fiscalization while the Checkbox integration is not implemented', async () => {
    const service = new FiscalService(new ConfigService({ CHECKBOX_LICENSE_KEY: 'key' }));

    await expect(service.fiscalizeReturn({ id: 1 })).rejects.toThrow('Checkbox integration not implemented yet');
  });
});
