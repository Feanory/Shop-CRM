import { SegmentedControl } from '@mantine/core';
import { periodPresets, type PeriodPreset } from '../utils/period';

interface PeriodPickerProps {
  value: PeriodPreset;
  onChange: (value: PeriodPreset) => void;
}

/** Report period switch: today, 7 days, 30 days, this month, 90 days. */
export const PeriodPicker = ({ value, onChange }: PeriodPickerProps) => (
  <SegmentedControl
    aria-label="Період"
    data={periodPresets}
    value={value}
    onChange={(preset) => onChange(preset as PeriodPreset)}
  />
);
