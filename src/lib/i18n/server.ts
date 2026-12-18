import { cookies, headers } from "next/headers";
import { LOCALE_COOKIE, detectLocale, normalizeLocale, type Locale } from "./config";

export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/**
 * Язык для серверного рендера: сохранённый выбор → язык устройства →
 * Accept-Language → русский.
 */
export async function getServerLocale(): Promise<Locale> {
  const store = await cookies();
  const saved = normalizeLocale(store.get(LOCALE_COOKIE)?.value);
  if (saved) return saved;

  const headerStore = await headers();
  const device =
    headerStore.get("x-device-language") ?? headerStore.get("x-app-language");
  const accept = headerStore.get("accept-language");
  return detectLocale(device, accept);
}

export async function hasSavedLocale(): Promise<boolean> {
  const store = await cookies();
  return Boolean(normalizeLocale(store.get(LOCALE_COOKIE)?.value));
}
