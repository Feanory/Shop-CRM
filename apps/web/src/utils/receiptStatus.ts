import type { ReceiptStatus } from '@crm/shared';

const labels: Record<ReceiptStatus, string> = {
  DRAFT: 'чернетка',
  POSTED: 'проведено',
};

const colors: Record<ReceiptStatus, string> = {
  DRAFT: 'orange',
  POSTED: 'green',
};

/** Ukrainian text for a receipt status. */
export const receiptStatusLabel = (status: ReceiptStatus): string => labels[status];

/** Badge color for a receipt status. */
export const receiptStatusColor = (status: ReceiptStatus): string => colors[status];

/** Options of the status filter above the receipts list. */
export const receiptStatusOptions = [
  { value: 'DRAFT', label: 'Чернетки' },
  { value: 'POSTED', label: 'Проведені' },
];
