"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useLocale } from "@/lib/i18n/LocaleProvider";
import { normalizeLocale } from "@/lib/i18n/config";
import { getStartParamPath } from "@/lib/miniapp";

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        ready: () => void;
        expand: () => void;
        initData: string;
        initDataUnsafe?: {
          start_param?: string;
          user?: { language_code?: string };
        };
        themeParams?: Record<string, string>;
        colorScheme?: "light" | "dark";
        setHeaderColor?: (color: string) => void;
        setBackgroundColor?: (color: string) => void;
        disableVerticalSwipes?: () => void;
        BackButton?: {
          show: () => void;
          hide: () => void;
          onClick: (fn: () => void) => void;
          offClick: (fn: () => void) => void;
        };
        HapticFeedback?: {
          impactOccurred: (style: "light" | "medium" | "heavy") => void;
          notificationOccurred: (type: "success" | "error" | "warning") => void;
        };
      };
    };
  }
}

function TelegramEffects() {
  const pathname = usePathname();
  const { locale, setLocale } = useLocale();
  const booted = useRef(false);
  const backHandler = useRef<() => void>(() => {
    if (window.history.length > 1) window.history.back();
    else window.location.replace("/");
  });

  // Один раз при входе: показать приложение, войти человеком, язык — из Telegram.
  useEffect(() => {
    if (booted.current) return;
    booted.current = true;

    const tg = window.Telegram?.WebApp;
    if (!tg) return;

    try {
      tg.ready();
      tg.expand();
      tg.disableVerticalSwipes?.();

      const bg =
        tg.themeParams?.bg_color || tg.themeParams?.secondary_bg_color || "#ffffff";
      tg.setHeaderColor?.(bg);
      tg.setBackgroundColor?.(bg);

      // Язык Telegram важнее языка телефона, но ручной выбор в профиле не перебиваем.
      const saved = document.cookie
        .split(";")
        .some((part) => part.trim().startsWith("intention_locale="));
      const tgLocale = normalizeLocale(tg.initDataUnsafe?.user?.language_code);
      if (!saved && tgLocale && tgLocale !== locale) {
        setLocale(tgLocale);
      }

      if (tg.initData) {
        fetch("/api/auth/telegram", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ initData: tg.initData }),
        }).catch(() => {});
      }

      // Кнопка весточки привела в конкретный чат/отклики — идём сразу туда.
      const target = getStartParamPath(tg.initDataUnsafe?.start_param);
      if (target && target.split("?")[0] !== window.location.pathname) {
        window.location.replace(target);
      }
    } catch {
      // Вне Telegram приложение работает как обычный сайт — это нормально.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Родная кнопка «назад» Telegram на всех экранах, кроме главной ленты.
  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    if (!tg?.BackButton) return;
    if (pathname && pathname !== "/") {
      tg.BackButton.show();
      tg.BackButton.onClick(backHandler.current);
    } else {
      tg.BackButton.hide();
    }
    return () => {
      tg.BackButton?.offClick(backHandler.current);
    };
  }, [pathname]);

  return null;
}

export function TmaProvider({ children }: { children: React.ReactNode }) {
  return (
    <>
      <TelegramEffects />
      {children}
    </>
  );
}
