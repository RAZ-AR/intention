import type { IntentionType } from "@prisma/client";

/**
 * Ауры — визуальная идентичность встречи.
 *
 * Каждая карточка — «открытка» с размытым пастельным свечением, как
 * отпечаток настроения, а не цветовая метка категории. Гамма выбирается
 * детерминированно по id встречи: соседние карточки в ленте разные, а одна
 * и та же встреча выглядит одинаково в ленте, откликах и чатах.
 * 18+ всегда уходит в сумеречные, тёмные ауры — тише в общей ленте.
 */

interface AuraPalette {
  name: string;
  /** Три тона подложки, сверху вниз */
  base: [string, string, string];
  /** Ядро и кольцо свечения */
  orb: [string, string];
  /** Второе, слабое свечение в углу */
  haze: string;
  /** Основной текст */
  ink: string;
  /** Приглушённый текст */
  muted: string;
  /** Цвет заголовка-«надписи» */
  accent: string;
  /** Подложка чипов */
  chip: string;
  actionBg: string;
  actionInk: string;
  dark: boolean;
}

const LIGHT_AURAS: AuraPalette[] = [
  {
    name: "morning",
    base: ["#BBD8F3", "#E6D5E6", "#F8CBAA"],
    orb: ["#FFE7D3", "#F5B8C6"],
    haze: "#C6E0F7",
    ink: "#24172A",
    muted: "#5A4560",
    accent: "#A3304F",
    chip: "rgba(255,255,255,0.42)",
    actionBg: "#24172A",
    actionInk: "#FFFFFF",
    dark: false,
  },
  {
    name: "always",
    base: ["#FCF0C6", "#FBE2C8", "#F8D6D3"],
    orb: ["#F39BBE", "#F8C5A8"],
    haze: "#FFF6D8",
    ink: "#2C1820",
    muted: "#56343F",
    accent: "#922657",
    chip: "rgba(255,255,255,0.45)",
    actionBg: "#2C1820",
    actionInk: "#FFFFFF",
    dark: false,
  },
  {
    name: "palpitating",
    base: ["#F7C8D5", "#F3B7C8", "#F9D5C0"],
    orb: ["#CDE69C", "#F39AB6"],
    haze: "#FBE0E6",
    ink: "#2A1320",
    muted: "#56303F",
    accent: "#8E2049",
    chip: "rgba(255,255,255,0.40)",
    actionBg: "#2A1320",
    actionInk: "#FFFFFF",
    dark: false,
  },
  {
    name: "wish",
    base: ["#B7E4CC", "#EED0DD", "#F9D0B4"],
    orb: ["#F7F3D9", "#F2B5CB"],
    haze: "#C9EFD8",
    ink: "#142620",
    muted: "#344C41",
    accent: "#1E5A41",
    chip: "rgba(255,255,255,0.42)",
    actionBg: "#142620",
    actionInk: "#FFFFFF",
    dark: false,
  },
  {
    name: "deep",
    base: ["#C8CBE9", "#DCCAE4", "#F3CFD9"],
    orb: ["#EDC0DF", "#B8C3EC"],
    haze: "#D8DCF4",
    ink: "#1D1F3E",
    muted: "#4B4C72",
    accent: "#30346A",
    chip: "rgba(255,255,255,0.42)",
    actionBg: "#1D1F3E",
    actionInk: "#FFFFFF",
    dark: false,
  },
  {
    name: "ember",
    base: ["#CCE0F5", "#F1D9DD", "#FBE1C3"],
    orb: ["#F5874D", "#F6B59D"],
    haze: "#D7E7F8",
    ink: "#28160D",
    muted: "#4B3124",
    accent: "#6E270A",
    chip: "rgba(255,255,255,0.45)",
    actionBg: "#28160D",
    actionInk: "#FFFFFF",
    dark: false,
  },
  {
    name: "iris",
    base: ["#F6C4DB", "#FBE6AA", "#C0E0F1"],
    orb: ["#FFF3BA", "#F6B5D2"],
    haze: "#D3EAF6",
    ink: "#25192B",
    muted: "#5C4864",
    accent: "#6E3482",
    chip: "rgba(255,255,255,0.42)",
    actionBg: "#25192B",
    actionInk: "#FFFFFF",
    dark: false,
  },
  {
    name: "apricot",
    base: ["#FFDDBF", "#FCC7A0", "#F9E7D3"],
    orb: ["#FF9D6E", "#FFD0A8"],
    haze: "#FFEBD9",
    ink: "#2A1408",
    muted: "#553521",
    accent: "#7E3011",
    chip: "rgba(255,255,255,0.45)",
    actionBg: "#2A1408",
    actionInk: "#FFFFFF",
    dark: false,
  },
];

const DUSK_AURAS: AuraPalette[] = [
  {
    name: "nocturne",
    base: ["#241F3B", "#43284B", "#6A3250"],
    orb: ["#94405F", "#4F3580"],
    haze: "#3A2F6B",
    ink: "#FFF5F8",
    muted: "#F7EBF1",
    accent: "#FFD3E2",
    chip: "rgba(255,255,255,0.12)",
    actionBg: "#FFF5F8",
    actionInk: "#1E1830",
    dark: true,
  },
  {
    name: "velvet",
    base: ["#1D2140", "#3B2A5A", "#76385A"],
    orb: ["#924A45", "#5E336C"],
    haze: "#2D3A70",
    ink: "#FFF6F2",
    muted: "#F8EDEE",
    accent: "#FFDACB",
    chip: "rgba(255,255,255,0.12)",
    actionBg: "#FFF6F2",
    actionInk: "#1D2140",
    dark: true,
  },
];

export interface Aura {
  name: string;
  /** Полный CSS `background` подложки */
  background: string;
  /** CSS `background` подвижного свечения */
  orb: string;
  /** Плоский представительный цвет (для мелких точек и fallback) */
  solid: string;
  ink: string;
  muted: string;
  accent: string;
  chip: string;
  actionBg: string;
  actionInk: string;
  dark: boolean;
  /** С какой стороны стоит «надпись» на открытке */
  align: "start" | "end";
}

/** FNV-1a: стабильный хеш строки без зависимостей */
function hash(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  // Финальное перемешивание (murmur3 fmix32): у FNV старшие биты
  // почти не меняются для похожих id, а мы берём из них раскладку.
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

function buildAura(p: AuraPalette, h: number): Aura {
  // Положение свечения и наклон подложки тоже зависят от seed,
  // поэтому даже одна гамма даёт разные карточки.
  const x = 22 + (h % 57); // 22–78 %
  const y = 18 + ((h >>> 8) % 50); // 18–67 %
  const angle = 150 + ((h >>> 16) % 60); // 150–209°
  const hazeCorner = (h >>> 24) % 2 === 0 ? "0% 100%" : "100% 0%";

  return {
    name: p.name,
    background: [
      `radial-gradient(90% 70% at ${hazeCorner}, ${p.haze} 0%, transparent 62%)`,
      `linear-gradient(${angle}deg, ${p.base[0]} 0%, ${p.base[1]} 52%, ${p.base[2]} 100%)`,
    ].join(", "),
    orb: `radial-gradient(circle at ${x}% ${y}%, ${p.orb[0]} 0%, ${p.orb[1]} 24%, transparent 56%)`,
    align: (h >>> 20) % 2 === 0 ? "start" : "end",
    solid: p.base[1],
    ink: p.ink,
    muted: p.muted,
    accent: p.accent,
    chip: p.chip,
    actionBg: p.actionBg,
    actionInk: p.actionInk,
    dark: p.dark,
  };
}

/** Аура конкретной встречи: seed — id объявления */
export function getAura(seed: string, intention?: IntentionType): Aura {
  const h = hash(seed);
  const pool = intention === "ADULT_18" ? DUSK_AURAS : LIGHT_AURAS;
  return buildAura(pool[h % pool.length], h);
}

/** Аура намерения без конкретной встречи (пикер формата и т.п.) */
const INTENTION_AURA_INDEX: Record<IntentionType, number> = {
  COFFEE: 7, // apricot
  WALK: 3, // wish
  DINNER: 5, // ember
  DATE: 4, // deep
  FLIRT: 2, // palpitating
  ADULT_18: 0, // nocturne
};

export function getIntentionTheme(value: IntentionType): Aura {
  const pool = value === "ADULT_18" ? DUSK_AURAS : LIGHT_AURAS;
  const palette = pool[INTENTION_AURA_INDEX[value] ?? 0] ?? LIGHT_AURAS[0];
  return buildAura(palette, hash(value));
}

/** Тёмная аура для личных блоков (профиль) */
export function getDuskAura(seed: string): Aura {
  const h = hash(seed);
  return buildAura(DUSK_AURAS[h % DUSK_AURAS.length], h);
}
