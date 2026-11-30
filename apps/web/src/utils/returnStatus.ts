import type { ReturnStatus } from '@crm/shared';

const labels: Record<ReturnStatus, string> = {
  NONE: '',
  PARTIAL: 'Частково',
  FULL: 'Повернено повністю',
};

const colors: Record<ReturnStatus, string> = {
  NONE: 'gray',
  PARTIAL: 'orange',
  FULL: 'red',
};

/** Ukrainian text for a sale's return status (empty when nothing was returned). */
export const returnStatusLabel = (status: ReturnStatus): string => labels[status];

/** Badge color for a sale's return status. */
export const returnStatusColor = (status: ReturnStatus): string => colors[status];
