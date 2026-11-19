import type { StocktakeHeader, StocktakeScope, StocktakeStatus } from '@crm/shared';

const labels: Record<StocktakeStatus, string> = {
  IN_PROGRESS: 'триває',
  POSTED: 'проведено',
};

const colors: Record<StocktakeStatus, string> = {
  IN_PROGRESS: 'orange',
  POSTED: 'green',
};

const scopeNames: Record<StocktakeScope, string> = {
  ALL: 'Весь магазин',
  BRAND: 'Бренд',
  CATEGORY: 'Категорія',
  CUSTOM: 'Довільні товари',
};

/** Ukrainian text for a stocktake status. */
export const stocktakeStatusLabel = (status: StocktakeStatus): string => labels[status];

/** Badge color for a stocktake status. */
export const stocktakeStatusColor = (status: StocktakeStatus): string => colors[status];

/** What the stocktake covers, e.g. "Бренд: Lavanda". */
export const stocktakeScopeLabel = (stocktake: Pick<StocktakeHeader, 'scope' | 'scopeValue'>): string => {
  const name = scopeNames[stocktake.scope];
  if (stocktake.scopeValue) {
    return `${name}: ${stocktake.scopeValue}`;
  }
  return name;
};

/** Options of the scope picker when starting a stocktake. */
export const stocktakeScopeOptions = [
  { value: 'ALL', label: scopeNames.ALL },
  { value: 'BRAND', label: scopeNames.BRAND },
  { value: 'CATEGORY', label: scopeNames.CATEGORY },
  { value: 'CUSTOM', label: scopeNames.CUSTOM },
];

/** Options of the status filter above the list. */
export const stocktakeStatusOptions = [
  { value: 'IN_PROGRESS', label: 'Тривають' },
  { value: 'POSTED', label: 'Проведені' },
];
