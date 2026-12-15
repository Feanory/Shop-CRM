import type { Language } from '@crm/shared';
import { useTranslation } from 'react-i18next';
import { i18n } from '../i18n';
import { storeLanguage } from '../i18n/language';

export const useLanguage = () => {
  const { i18n: instance } = useTranslation(undefined, { i18n });
  const language: Language = instance.language === 'uk' ? 'uk' : 'en';

  const changeLanguage = (next: Language) => {
    storeLanguage(next);
    void i18n.changeLanguage(next);
  };

  return { language, changeLanguage };
};
