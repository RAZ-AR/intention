const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * Куда вести человека после запуска миниаппa по кнопке из весточки.
 * Форматы: chat_<id>, listing_<id>, requests, profile.
 * Всё остальное игнорируем — чужие адреса внутрь приложения не пускаем.
 */
export function getStartParamPath(startParam: string | null | undefined): string | null {
  if (!startParam) return null;
  const value = startParam.trim();

  if (value === "requests") return "/requests";
  if (value === "profile") return "/profile";
  if (value === "chats") return "/chats";

  if (value.startsWith("chat_")) {
    const id = value.slice("chat_".length);
    return SAFE_ID.test(id) ? `/chats/${id}` : null;
  }

  if (value.startsWith("listing_")) {
    const id = value.slice("listing_".length);
    return SAFE_ID.test(id) ? `/?listing=${encodeURIComponent(id)}` : null;
  }

  return null;
}

/** Адрес приложения для кнопок в Telegram. Без завершающего слэша. */
export function getAppUrl(): string {
  const raw =
    process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

export function getAppPathUrl(path: string): string {
  if (!path.startsWith("/")) return getAppUrl();
  return `${getAppUrl()}${path}`;
}
