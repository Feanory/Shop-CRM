import type { Language } from '@crm/shared';
import { i18n } from '../i18n';
import type { ReportGroup } from '../types/reports';

/** Options for the "group by brand / category" switch in reports. */
export const reportGroupOptions = (language: Language): { value: ReportGroup; label: string }[] => {
  const t = i18n.getFixedT(language);
  return [
    { value: 'brand', label: t('reports.byBrand') },
    { value: 'category', label: t('reports.byCategory') },
  ];
};
