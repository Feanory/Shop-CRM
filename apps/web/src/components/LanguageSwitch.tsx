import { SegmentedControl } from '@mantine/core';
import type { Language } from '@crm/shared';
import { useTranslation } from 'react-i18next';
import { LANGUAGES } from '../i18n/language';

type LanguageSwitchProps = {
  value: Language;
  onChange: (language: Language) => void;
};

/** Toggle between English and Ukrainian. */
export const LanguageSwitch = ({ value, onChange }: LanguageSwitchProps) => {
  const { t } = useTranslation();

  const handleChange = (next: string) => {
    if (next === value) {
      return;
    }
    onChange(next === 'uk' ? 'uk' : 'en');
  };

  return (
    <SegmentedControl
      size="xs"
      aria-label={t('language.label')}
      data={LANGUAGES}
      value={value}
      onChange={handleChange}
    />
  );
};
