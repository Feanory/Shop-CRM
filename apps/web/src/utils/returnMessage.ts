import type { SaleReturn } from '@crm/shared';
import { formatAmount } from './money';

/** Success message after a return; warns when the return receipt was not fiscalized. */
export const returnSuccessMessage = (saleReturn: SaleReturn): string => {
  const message = `Повернення на ${formatAmount(saleReturn.total)} ₴ проведено`;
  if (saleReturn.fiscalStatus === 'FAILED') {
    return `${message}. Чек повернення не фіскалізовано`;
  }
  return message;
};
