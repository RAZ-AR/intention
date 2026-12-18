"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { useLocale } from "@/lib/i18n/LocaleProvider";
import { INTL_LOCALE, type Locale } from "@/lib/i18n/config";

export function formatCountdown(ms: number, locale: Locale): string {
  const d = locale === "ru" ? "д" : "d";
  const h = locale === "ru" ? "ч" : "h";
  const m = locale === "ru" ? "м" : "m";
  const min = locale === "ru" ? "мин" : "min";

  const totalMin = Math.floor(ms / 60000);
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    return `${days}${d} ${hours % 24}${h}`;
  }
  if (hours > 0) return `${hours}${h} ${mins}${m}`;
  return `${Math.max(1, mins)} ${min}`;
}

export function formatStartTime(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleTimeString(INTL_LOCALE[locale], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function CountdownBadge({
  targetIso,
  prefix,
  onColor = false,
}: {
  targetIso: string;
  prefix?: string;
  onColor?: boolean;
}) {
  const { locale, t } = useLocale();
  const [remainingMs, setRemainingMs] = useState(() => new Date(targetIso).getTime() - Date.now());

  useEffect(() => {
    const id = setInterval(() => {
      setRemainingMs(new Date(targetIso).getTime() - Date.now());
    }, 15000);
    return () => clearInterval(id);
  }, [targetIso]);

  const urgent = remainingMs > 0 && remainingMs <= 30 * 60 * 1000;
  const label =
    remainingMs <= 0
      ? t("countdown.expired")
      : `${prefix ?? t("countdown.prefix")} ${formatCountdown(remainingMs, locale)}`.trim();

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] ${
        urgent
          ? "bg-[#FFF1F0] font-semibold text-[#E53935]"
          : onColor
          ? "bg-white/75 font-bold text-[#111113] backdrop-blur"
          : "bg-[#F4F4F6] font-medium text-[#52525B]"
      }`}
    >
      <Clock className="h-3 w-3" strokeWidth={2.1} />
      {label}
    </span>
  );
}
