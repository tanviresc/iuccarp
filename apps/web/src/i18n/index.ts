import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';

import enAuth from './locales/en/auth.json';
import enCommon from './locales/en/common.json';
import enErrors from './locales/en/errors.json';
import enHome from './locales/en/home.json';
import enNav from './locales/en/nav.json';
import enPortalHome from './locales/en/portalHome.json';

import bnAuth from './locales/bn/auth.json';
import bnCommon from './locales/bn/common.json';
import bnErrors from './locales/bn/errors.json';
import bnHome from './locales/bn/home.json';
import bnNav from './locales/bn/nav.json';
import bnPortalHome from './locales/bn/portalHome.json';

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: {
        common: enCommon,
        auth: enAuth,
        nav: enNav,
        home: enHome,
        portalHome: enPortalHome,
        errors: enErrors,
      },
      bn: {
        common: bnCommon,
        auth: bnAuth,
        nav: bnNav,
        home: bnHome,
        portalHome: bnPortalHome,
        errors: bnErrors,
      },
    },
    lng: 'en',
    fallbackLng: 'en',
    supportedLngs: ['en', 'bn'],
    defaultNS: 'common',
    ns: ['common', 'auth', 'nav', 'home', 'portalHome', 'errors'],
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: 'iuccarp_lang',
      caches: ['localStorage'],
    },
    interpolation: {
      escapeValue: false,
    },
  });

function syncHtmlLang(lng: string) {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lng.startsWith('bn') ? 'bn' : 'en';
  }
}

syncHtmlLang(i18n.language || 'en');
i18n.on('languageChanged', syncHtmlLang);

export default i18n;
