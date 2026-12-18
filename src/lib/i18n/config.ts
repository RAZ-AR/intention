export const LOCALES = ["ru", "en"] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "ru";

export const LOCALE_COOKIE = "intention_locale";

export const LOCALE_LABELS: Record<Locale, string> = {
  ru: "Русский",
  en: "English",
};

/** Short label for tiny UI (segmented control). */
export const LOCALE_SHORT: Record<Locale, string> = {
  ru: "RU",
  en: "EN",
};

export const INTL_LOCALE: Record<Locale, string> = {
  ru: "ru-RU",
  en: "en-US",
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

export function normalizeLocale(value: string | null | undefined): Locale | null {
  if (!value) return null;
  const base = value.trim().toLowerCase().split("-")[0];
  return isLocale(base) ? base : null;
}

/**
 * Picks the interface language on first visit: phone/browser language first,
 * then Accept-Language, then Russian (first market is Russian-speaking Yerevan).
 */
export function detectLocale(
  deviceLanguage: string | null | undefined,
  acceptLanguage: string | null | undefined
): Locale {
  const fromDevice = normalizeLocale(deviceLanguage);
  if (fromDevice) return fromDevice;

  const header = acceptLanguage ?? "";
  const ordered = header
    .split(",")
    .map((part) => {
      const [tag, q] = part.trim().split(";q=");
      return { tag: normalizeLocale(tag), weight: q ? Number(q) : 1 };
    })
    .filter((entry) => entry.tag)
    .sort((a, b) => b.weight - a.weight);

  return ordered[0]?.tag ?? DEFAULT_LOCALE;
}
