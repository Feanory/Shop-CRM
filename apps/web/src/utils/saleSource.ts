import type { Language, SaleSource } from '@crm/shared';
import { i18n } from '../i18n';

/** Text for where a sale came from, in the given language. */
export const saleSourceLabel = (source: SaleSource, language: Language): string =>
  i18n.getFixedT(language)(`saleSource.${source}`);
