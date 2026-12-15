import type { Language, SaleReturn } from '@crm/shared';
import { i18n } from '../i18n';
import { formatMoney } from './money';

/** Success message after a return; warns when the return receipt was not fiscalized. */
export const returnSuccessMessage = (saleReturn: SaleReturn, language: Language): string => {
  const t = i18n.getFixedT(language);
  const message = t('sales.returnDone', { sum: formatMoney(saleReturn.total, language) });
  if (saleReturn.fiscalStatus === 'FAILED') {
    return `${message}. ${t('sales.returnNotFiscalized')}`;
  }
  return message;
};
