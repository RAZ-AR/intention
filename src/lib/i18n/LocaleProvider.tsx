"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  LOCALE_COOKIE,
  detectLocale,
  normalizeLocale,
  type Locale,
} from "./config";
import { translate, type MessageKey, type TranslateVars } from "./index";

interface LocaleContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: (key: MessageKey, vars?: TranslateVars) => string;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export function LocaleProvider({
  initialLocale,
  savedLocale,
  children,
}: {
  initialLocale: Locale;
  /** true, если человек уже выбирал язык руками или он определён ранее */
  savedLocale: boolean;
  children: React.ReactNode;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    document.documentElement.lang = next;
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
  }, []);

  // Первый визит: подхватываем язык устройства, не дожидаясь выбора в профиле.
  useEffect(() => {
    if (savedLocale) return;
    const deviceLanguage =
      typeof navigator !== "undefined"
        ? navigator.languages?.[0] ?? navigator.language
        : null;
    const detected = detectLocale(deviceLanguage, null);
    if (normalizeLocale(detected) !== locale) setLocale(detected);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      setLocale,
      t: (key, vars) => translate(locale, key, vars),
    }),
    [locale, setLocale]
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    // Безопасный фолбэк: компонент вне провайдера не падает.
    return {
      locale: "ru",
      setLocale: () => {},
      t: (key, vars) => translate("ru", key, vars),
    };
  }
  return ctx;
}

/** Короткий хелпер для экранов: const tr = useT(); tr("nav.feed") */
export function useT() {
  return useLocale().t;
}
