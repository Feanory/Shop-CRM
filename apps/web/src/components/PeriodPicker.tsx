import { SegmentedControl } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../hooks/useLanguage';
import { periodPresets, type PeriodPreset } from '../utils/period';

interface PeriodPickerProps {
  value: PeriodPreset;
  onChange: (value: PeriodPreset) => void;
}

/** Report period switch: today, 7 days, 30 days, this month, 90 days. */
export const PeriodPicker = ({ value, onChange }: PeriodPickerProps) => {
  const { t } = useTranslation();
  const { language } = useLanguage();

  return (
    <SegmentedControl
      aria-label={t('reports.period')}
      data={periodPresets(language)}
      value={value}
      onChange={(preset) => onChange(preset as PeriodPreset)}
    />
  );
};
