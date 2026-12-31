import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Language } from '../types/game';
import { translations, Translations } from './translations';

interface I18nContextValue {
  language: Language;
  dir: 'rtl' | 'ltr';
  t: Translations;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
}

const I18nContext = createContext<I18nContextValue | null>(null);

interface I18nProviderProps {
  initialLanguage: Language;
  onLanguageChange?: (lang: Language) => void;
  children: React.ReactNode;
}

export const I18nProvider: React.FC<I18nProviderProps> = ({
  initialLanguage,
  onLanguageChange,
  children,
}) => {
  const [language, setLanguageState] = useState<Language>(initialLanguage);

  const dir: 'rtl' | 'ltr' = language === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = dir;
  }, [language, dir]);

  const setLanguage = useCallback(
    (lang: Language) => {
      setLanguageState(lang);
      onLanguageChange?.(lang);
    },
    [onLanguageChange],
  );

  const toggleLanguage = useCallback(() => {
    setLanguage(language === 'ar' ? 'en' : 'ar');
  }, [language, setLanguage]);

  const value = useMemo<I18nContextValue>(
    () => ({
      language,
      dir,
      t: translations[language],
      setLanguage,
      toggleLanguage,
    }),
    [language, dir, setLanguage, toggleLanguage],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return ctx;
}
