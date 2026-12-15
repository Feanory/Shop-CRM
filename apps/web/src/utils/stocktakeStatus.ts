import type { Language, StocktakeHeader, StocktakeStatus } from '@crm/shared';
import { i18n } from '../i18n';

const colors: Record<StocktakeStatus, string> = {
  IN_PROGRESS: 'orange',
  POSTED: 'green',
};

/** Text for a stocktake status in the given language. */
export const stocktakeStatusLabel = (status: StocktakeStatus, language: Language): string =>
  i18n.getFixedT(language)(`stocktakes.status.${status}`);

/** Badge color for a stocktake status. */
export const stocktakeStatusColor = (status: StocktakeStatus): string => colors[status];

/** What the stocktake covers, e.g. "Brand: Lavanda". */
export const stocktakeScopeLabel = (
  stocktake: Pick<StocktakeHeader, 'scope' | 'scopeValue'>,
  language: Language,
): string => {
  const t = i18n.getFixedT(language);
  const name = t(`stocktakes.scope.${stocktake.scope}`);
  if (stocktake.scopeValue) {
    return t('stocktakes.scopeWithValue', { name, value: stocktake.scopeValue });
  }
  return name;
};

/** Options of the status filter above the list. */
export const stocktakeStatusOptions = (language: Language) => {
  const t = i18n.getFixedT(language);
  return [
    { value: 'IN_PROGRESS', label: t('stocktakes.inProgressFilter') },
    { value: 'POSTED', label: t('stocktakes.postedFilter') },
  ];
};
