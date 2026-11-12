import type { FiscalStatus } from '@crm/shared';

const labels: Record<FiscalStatus, string> = {
  PENDING: 'очікує фіскалізації',
  FISCALIZED: 'фіскалізовано',
  FAILED: 'помилка фіскалізації',
  SKIPPED: 'без фіскалізації',
};

/** Ukrainian text for a sale's fiscal status. */
export const fiscalStatusLabel = (status: FiscalStatus): string => labels[status];
