import type { FiscalStatus, Language } from '@crm/shared';
import { i18n } from '../i18n';

/** Text for a sale's fiscal status in the given language. */
export const fiscalStatusLabel = (status: FiscalStatus, language: Language): string =>
  i18n.getFixedT(language)(`fiscalStatus.${status}`);
