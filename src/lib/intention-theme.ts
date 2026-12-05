import type { IntentionType } from "@prisma/client";

export interface IntentionTheme {
  /** Основной фон плитки */
  bg: string;
  /** Основной текст на плитке */
  ink: string;
  /** Приглушённый текст на плитке */
  muted: string;
  /** Полупрозрачная подложка визуального блока */
  blob: string;
  /** Мягкий акцент для чипов */
  soft: string;
  /** Кнопка внутри плитки */
  actionBg: string;
  actionInk: string;
}

/**
 * Палитра намерений: тёплые плоские цвета, без градиентов.
 * 18+ намеренно уходит в тёмный, чтобы не кричать в общей ленте.
 */
export const INTENTION_THEME: Record<IntentionType, IntentionTheme> = {
  COFFEE: {
    bg: "#F7BE74",
    ink: "#171310",
    muted: "#5C4526",
    blob: "#FFE3BC",
    soft: "#FFD39A",
    actionBg: "#171310",
    actionInk: "#FFFFFF",
  },
  WALK: {
    bg: "#C9EE72",
    ink: "#14180A",
    muted: "#46521F",
    blob: "#ECFBC8",
    soft: "#DCF6A2",
    actionBg: "#14180A",
    actionInk: "#FFFFFF",
  },
  DINNER: {
    bg: "#FFA98C",
    ink: "#1D0F0A",
    muted: "#63301F",
    blob: "#FFDCCF",
    soft: "#FFC3B0",
    actionBg: "#1D0F0A",
    actionInk: "#FFFFFF",
  },
  DATE: {
    bg: "#C9B6FF",
    ink: "#150E24",
    muted: "#453268",
    blob: "#EDE5FF",
    soft: "#DCCFFF",
    actionBg: "#150E24",
    actionInk: "#FFFFFF",
  },
  FLIRT: {
    bg: "#FF9FC2",
    ink: "#200A13",
    muted: "#64263C",
    blob: "#FFE0EC",
    soft: "#FFC1D6",
    actionBg: "#200A13",
    actionInk: "#FFFFFF",
  },
  ADULT_18: {
    bg: "#1B1B1D",
    ink: "#FFFFFF",
    muted: "#B9B9C0",
    blob: "#333337",
    soft: "#2A2A2E",
    actionBg: "#FFFFFF",
    actionInk: "#111113",
  },
};

export function getIntentionTheme(value: IntentionType): IntentionTheme {
  return INTENTION_THEME[value] ?? INTENTION_THEME.COFFEE;
}
