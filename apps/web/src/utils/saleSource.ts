import type { SaleSource } from '@crm/shared';

const labels: Record<SaleSource, string> = {
  POS: 'Каса',
  IMPORT: 'Імпорт',
  HOROSHOP: 'Хорошоп',
};

/** Ukrainian text for where a sale came from. */
export const saleSourceLabel = (source: SaleSource): string => labels[source];
