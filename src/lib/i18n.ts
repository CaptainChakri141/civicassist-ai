import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import teCommon from '../locales/te/common.json';
import teHome from '../locales/te/home.json';
import teSchemes from '../locales/te/schemes.json';
import teEducation from '../locales/te/education.json';
import teAssistant from '../locales/te/assistant.json';
import teAdmin from '../locales/te/admin.json';

import enCommon from '../locales/en/common.json';
import enHome from '../locales/en/home.json';
import enSchemes from '../locales/en/schemes.json';
import enEducation from '../locales/en/education.json';
import enAssistant from '../locales/en/assistant.json';
import enAdmin from '../locales/en/admin.json';

import hiCommon from '../locales/hi/common.json';
import hiHome from '../locales/hi/home.json';
import hiSchemes from '../locales/hi/schemes.json';
import hiEducation from '../locales/hi/education.json';
import hiAssistant from '../locales/hi/assistant.json';
import hiAdmin from '../locales/hi/admin.json';

const LANGUAGE_STORAGE_KEY = 'civic-language';

function getInitialLanguage(): 'te' | 'en' | 'hi' {
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (saved === 'en' || saved === 'te' || saved === 'hi') {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'te';
}

const resources = {
  te: {
    common: teCommon,
    home: teHome,
    schemes: teSchemes,
    education: teEducation,
    assistant: teAssistant,
    admin: teAdmin,
  },
  en: {
    common: enCommon,
    home: enHome,
    schemes: enSchemes,
    education: enEducation,
    assistant: enAssistant,
    admin: enAdmin,
  },
  hi: {
    common: hiCommon,
    home: hiHome,
    schemes: hiSchemes,
    education: hiEducation,
    assistant: hiAssistant,
    admin: hiAdmin,
  },
};

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources,
    lng: getInitialLanguage(),
    fallbackLng: 'te',
    defaultNS: 'common',
    ns: ['common', 'home', 'schemes', 'education', 'assistant', 'admin'],
    interpolation: { escapeValue: false },
  });

  i18n.on('languageChanged', (lng) => {
    const normalized = lng === 'en' ? 'en' : lng === 'hi' ? 'hi' : 'te';
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, normalized);
    } catch {
      // Ignore
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = normalized;
    }
  });
}

export default i18n;
