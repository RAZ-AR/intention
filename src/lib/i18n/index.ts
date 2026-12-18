import { DEFAULT_LOCALE, type Locale } from "./config";
import { messages, type MessageKey } from "./messages";

export type { Locale } from "./config";
export type { MessageKey } from "./messages";
export { DEFAULT_LOCALE, LOCALE_COOKIE, LOCALE_LABELS, LOCALE_SHORT, INTL_LOCALE, LOCALES, detectLocale, normalizeLocale, isLocale } from "./config";

export type TranslateVars = Record<string, string | number>;

export function translate(
  locale: Locale,
  key: MessageKey,
  vars?: TranslateVars
): string {
  const dictionary = messages[locale] ?? messages[DEFAULT_LOCALE];
  let text = dictionary[key] ?? messages[DEFAULT_LOCALE][key] ?? key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
}

/** Короткий алиас для экранов: t(locale, "nav.feed"). */
export const t = translate;

/**
 * Счётчик с правильной формой:
 * русский — 1 отклик / 2 отклика / 5 откликов, английский — request(s).
 */
export function pluralCount(
  locale: Locale,
  count: number,
  keys: { one: MessageKey; few: MessageKey; many: MessageKey }
): string {
  if (locale === "en") {
    return translate(locale, count === 1 ? keys.one : keys.many, { count });
  }
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return translate(locale, keys.one, { count });
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) {
    return translate(locale, keys.few, { count });
  }
  return translate(locale, keys.many, { count });
}
