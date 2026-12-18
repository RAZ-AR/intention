"use client";

import { LOCALES, LOCALE_LABELS, LOCALE_SHORT } from "@/lib/i18n/config";
import { useLocale } from "@/lib/i18n/LocaleProvider";

export function LanguageSwitcher() {
  const { locale, setLocale, t } = useLocale();

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-extrabold text-[#111113]">
          {t("profile.language")}
        </span>
        <div
          role="group"
          aria-label={t("profile.language")}
          className="flex items-center gap-1 rounded-full bg-[#f3eaed] p-1"
        >
          {LOCALES.map((code) => {
            const active = locale === code;
            return (
              <button
                key={code}
                type="button"
                onClick={() => {
                  setLocale(code);
                  // Язык весточек в Telegram следует за языком интерфейса.
                  fetch("/api/profile/notifications", {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ locale: code }),
                  }).catch(() => {});
                }}
                aria-pressed={active}
                title={LOCALE_LABELS[code]}
                className={`rounded-full px-3 py-1.5 text-[11px] font-extrabold transition active:scale-95 ${
                  active
                    ? "bg-[#111113] text-white"
                    : "text-[#665c68] hover:text-[#111113]"
                }`}
              >
                {LOCALE_SHORT[code]}
              </button>
            );
          })}
        </div>
      </div>
      <p className="text-[11px] leading-relaxed text-[#665c68]">
        {t("profile.languageHint")}
      </p>
    </div>
  );
}
