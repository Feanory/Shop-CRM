import type { ReportGroup } from '../types/reports';

/** Options for the "group by brand / category" switch in reports. */
export const reportGroupOptions: { value: ReportGroup; label: string }[] = [
  { value: 'brand', label: 'За брендами' },
  { value: 'category', label: 'За категоріями' },
];
