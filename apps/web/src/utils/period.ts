import type { Language } from '@crm/shared';
import { i18n } from '../i18n';

export type PeriodPreset = 'today' | 'week' | 'month' | 'thisMonth' | 'quarter';

export interface Period {
  from: string;
  to: string;
}

export const periodPresets = (language: Language): { value: PeriodPreset; label: string }[] => {
  const t = i18n.getFixedT(language);
  return [
    { value: 'today', label: t('reports.presetToday') },
    { value: 'week', label: t('reports.presetWeek') },
    { value: 'month', label: t('reports.presetMonth') },
    { value: 'thisMonth', label: t('reports.presetThisMonth') },
    { value: 'quarter', label: t('reports.presetQuarter') },
  ];
};

const startOfDay = (date: Date): Date => new Date(date.getFullYear(), date.getMonth(), date.getDate());

/** "7 days" is today and the 6 days before. */
const daysBack = (now: Date, days: number): Date => {
  const start = startOfDay(now);
  start.setDate(start.getDate() - (days - 1));
  return start;
};

/** ISO period for a preset, ending now. Days start at local midnight. */
export const resolvePeriod = (preset: PeriodPreset, now = new Date()): Period => {
  let start = startOfDay(now);
  if (preset === 'week') {
    start = daysBack(now, 7);
  }
  if (preset === 'month') {
    start = daysBack(now, 30);
  }
  if (preset === 'quarter') {
    start = daysBack(now, 90);
  }
  if (preset === 'thisMonth') {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
  }
  return { from: start.toISOString(), to: now.toISOString() };
};
