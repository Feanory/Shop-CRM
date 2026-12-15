import type { Language, ReceiptStatus } from '@crm/shared';
import { i18n } from '../i18n';

const colors: Record<ReceiptStatus, string> = {
  DRAFT: 'orange',
  POSTED: 'green',
};

/** Text for a receipt status in the given language. */
export const receiptStatusLabel = (status: ReceiptStatus, language: Language): string =>
  i18n.getFixedT(language)(`receiptStatus.${status}`);

/** Badge color for a receipt status. */
export const receiptStatusColor = (status: ReceiptStatus): string => colors[status];

/** Options of the status filter above the receipts list. */
export const receiptStatusOptions = (language: Language) => {
  const t = i18n.getFixedT(language);
  return [
    { value: 'DRAFT', label: t('receipts.drafts') },
    { value: 'POSTED', label: t('receipts.posted') },
  ];
};
