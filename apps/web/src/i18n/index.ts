import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { en } from './en';
import { readStoredLanguage } from './language';
import { uk } from './uk';

export const i18n = i18next.createInstance();

const syncDocument = () => {
  document.documentElement.lang = i18n.language;
  document.title = i18n.t('app.title');
};

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, uk: { translation: uk } },
  lng: readStoredLanguage(),
  fallbackLng: 'en',
  initAsync: false,
  interpolation: { escapeValue: false },
});

syncDocument();
i18n.on('languageChanged', syncDocument);
