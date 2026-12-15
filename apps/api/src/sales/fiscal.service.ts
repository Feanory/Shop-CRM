import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface FiscalResult {
  status: 'FISCALIZED' | 'SKIPPED';
  fiscalId: string | null;
}

/**
 * PRRO (software cash register) integration point.
 * TODO: implement Checkbox API:
 *   1. POST /cashier/signinPinCode (license key + cashier PIN) -> token
 *   2. ensure shift is open: POST /shifts
 *   3. POST /receipts/sell with goods + payments (+ the receipt discount from Sale.discount)
 *   4. store returned fiscal_code as fiscalId
 * TODO: Checkbox return receipt: POST /receipts/sell with is_return for sale returns.
 * Until configured, sales are saved with status SKIPPED.
 */
@Injectable()
export class FiscalService {
  private readonly logger = new Logger(FiscalService.name);

  constructor(private readonly config: ConfigService) {}

  async fiscalize(sale: { id: number }): Promise<FiscalResult> {
    return this.runStub(`sale ${sale.id}`);
  }

  async fiscalizeReturn(saleReturn: { id: number }): Promise<FiscalResult> {
    return this.runStub(`return ${saleReturn.id}`);
  }

  private runStub(label: string): FiscalResult {
    const licenseKey = this.config.get<string>('CHECKBOX_LICENSE_KEY');
    if (!licenseKey) {
      this.logger.warn(`Checkbox not configured — ${label} not fiscalized`);
      return { status: 'SKIPPED', fiscalId: null };
    }
    throw new Error('Checkbox integration not implemented yet');
  }
}
