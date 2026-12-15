import type { Language, ReturnStatus } from '@crm/shared';
import { i18n } from '../i18n';

const colors: Record<ReturnStatus, string> = {
  NONE: 'gray',
  PARTIAL: 'orange',
  FULL: 'red',
};

/** Text for a sale's return status in the given language (empty when nothing was returned). */
export const returnStatusLabel = (status: ReturnStatus, language: Language): string => {
  if (status === 'NONE') {
    return '';
  }
  return i18n.getFixedT(language)(`returnStatus.${status}`);
};

/** Badge color for a sale's return status. */
export const returnStatusColor = (status: ReturnStatus): string => colors[status];
