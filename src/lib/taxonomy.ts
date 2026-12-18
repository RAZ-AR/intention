import type {
  ApplicationStatus,
  BodyType,
  Gender,
  IntentionType,
  IntimatePrivacy,
  ListingStatus,
  PhotoPrivacy,
  PlaceOption,
} from "@prisma/client";
import { DEFAULT_LOCALE, translate, type Locale, type MessageKey } from "@/lib/i18n";

export interface TaxonomyItem<T extends string> {
  value: T;
  label: string;
  shortLabel: string;
  icon: string;
  description?: string;
  adultOnly?: boolean;
}

/**
 * Текст элемента справочника на нужном языке.
 * Сами массивы хранят русские подписи как запасной вариант.
 */
function metaText(
  kind: "gender" | "intention" | "place" | "body" | "intimate" | "photo" | "pref" | "stop",
  value: string,
  field: "label" | "short" | "description",
  locale: Locale,
  fallback: string
): string {
  const key = `${kind}.${value}.${field}` as MessageKey;
  const translated = translate(locale, key);
  return translated === key ? fallback : translated;
}

export const GENDERS: TaxonomyItem<Gender>[] = [
  { value: "WOMAN", label: "Женщина", shortLabel: "Ж", icon: "♀" },
  { value: "MAN", label: "Мужчина", shortLabel: "М", icon: "♂" },
  { value: "NON_BINARY", label: "Небинарная персона", shortLabel: "NB", icon: "⚧" },
  { value: "COUPLE", label: "Пара", shortLabel: "Пара", icon: "⚤" },
  { value: "TRANS", label: "Транс-персона", shortLabel: "Т", icon: "🏳️‍⚧️" },
  { value: "OTHER", label: "Другое", shortLabel: "Др.", icon: "✦" },
];

export const INTENTIONS: TaxonomyItem<IntentionType>[] = [
  {
    value: "COFFEE",
    label: "Кофе",
    shortLabel: "Кофе",
    icon: "☕",
    description: "Короткая встреча на 30–60 минут",
  },
  {
    value: "WALK",
    label: "Прогулка",
    shortLabel: "Прогулка",
    icon: "🚶",
    description: "Пройтись по городу или парку",
  },
  {
    value: "DINNER",
    label: "Бар / Ужин",
    shortLabel: "Ужин",
    icon: "🍷",
    description: "Вечер в баре или ресторане",
  },
  {
    value: "DATE",
    label: "Свидание",
    shortLabel: "Свидание",
    icon: "💫",
    description: "Романтический формат",
  },
  {
    value: "FLIRT",
    label: "Флирт",
    shortLabel: "Флирт",
    icon: "🔥",
    description: "Лёгкое притяжение без обязательств",
  },
  {
    value: "ADULT_18",
    label: "18+ Встреча",
    shortLabel: "18+",
    icon: "🔞",
    description: "Взрослый формат по обоюдному согласию",
    adultOnly: true,
  },
];

export const PLACE_OPTIONS: TaxonomyItem<PlaceOption>[] = [
  { value: "HAS_PLACE", label: "Есть место", shortLabel: "Есть место", icon: "🏠" },
  { value: "NO_PLACE", label: "Нет места", shortLabel: "Нет места", icon: "🚫" },
  {
    value: "NEUTRAL",
    label: "Нейтральная территория",
    shortLabel: "Город/кафе",
    icon: "🌆",
  },
  { value: "HOTEL_SPLIT", label: "Отель / пополам", shortLabel: "Отель", icon: "🏨" },
];

export const BODY_TYPES: TaxonomyItem<BodyType>[] = [
  { value: "SLIM", label: "Стройное", shortLabel: "Стройное", icon: "✦" },
  { value: "ATHLETIC", label: "Спортивное", shortLabel: "Спорт", icon: "⚡" },
  { value: "AVERAGE", label: "Среднее", shortLabel: "Среднее", icon: "●" },
  { value: "CURVY", label: "Аппетитное", shortLabel: "Curvy", icon: "◈" },
  { value: "MUSCULAR", label: "Атлетичное", shortLabel: "Атлет", icon: "💪" },
  { value: "PLUS", label: "Плюс-сайз", shortLabel: "Plus", icon: "◉" },
  { value: "OTHER", label: "Другое", shortLabel: "Другое", icon: "○" },
];

export const CHEST_SIZES = ["AA", "A", "B", "C", "D", "DD", "E+"];

export const INTIMATE_PRIVACY_OPTIONS: TaxonomyItem<IntimatePrivacy>[] = [
  {
    value: "HIDDEN",
    label: "Скрыто от всех",
    shortLabel: "Скрыто",
    icon: "🙈",
    description: "Никто не видит интимные параметры",
  },
  {
    value: "ON_ADULT_APPLY",
    label: "При отклике на 18+",
    shortLabel: "На 18+ отклик",
    icon: "🔞",
    description: "Видит автор 18+ карточки при вашем отклике",
  },
  {
    value: "ON_MATCH_ONLY",
    label: "Только в чате",
    shortLabel: "Только чат",
    icon: "🔒",
    description: "Открывается только после взаимного выбора",
  },
];

export const PHOTO_PRIVACY_OPTIONS: TaxonomyItem<PhotoPrivacy>[] = [
  {
    value: "BLUR_UNTIL_APPLY",
    label: "Размыты до отклика",
    shortLabel: "До отклика",
    icon: "🫧",
    description: "В ленте блюр; открываются автору при отклике и при мэтче",
  },
  {
    value: "BLUR_UNTIL_MATCH",
    label: "Размыты до выбора",
    shortLabel: "До выбора",
    icon: "🔒",
    description: "Открываются только после взаимного выбора",
  },
  {
    value: "PUBLIC",
    label: "Открыты всем",
    shortLabel: "Открыты",
    icon: "👁",
    description: "Видны без размытия в ленте",
  },
];

export const EXTENDED_PREFERENCES: {
  id: string;
  label: string;
  icon: string;
  group: "vibe" | "dynamic" | "adult";
}[] = [
  { id: "deep_talk", label: "Глубокие разговоры", icon: "💬", group: "vibe" },
  { id: "no_rush", label: "Без спешки", icon: "🕯", group: "vibe" },
  { id: "spontaneous", label: "Спонтанность", icon: "⚡", group: "vibe" },
  { id: "night_owl", label: "Ночные встречи", icon: "🌙", group: "vibe" },
  { id: "tactile", label: "Тактильность и нежность", icon: "🤍", group: "vibe" },
  { id: "massage", label: "Массаж и релакс", icon: "✨", group: "vibe" },
  { id: "dominant", label: "Доминирование (Top/Dom)", icon: "🖤", group: "dynamic" },
  { id: "submissive", label: "Подчинение (Bottom/Sub)", icon: "🔗", group: "dynamic" },
  { id: "switch", label: "Свитч (Switch)", icon: "🔄", group: "dynamic" },
  { id: "roleplay", label: "Ролевые сценарии", icon: "🎭", group: "adult" },
  { id: "light_bdsm", label: "Лёгкий БДСМ / эстетика", icon: "⛓", group: "adult" },
  { id: "fwb", label: "Регулярные встречи (FWB)", icon: "🔥", group: "adult" },
  { id: "one_night", label: "На одну ночь (ONS)", icon: "🌃", group: "adult" },
  { id: "open_minded", label: "Секс-позитив / эксперименты", icon: "🔞", group: "adult" },
  { id: "couple_friendly", label: "Открыт(а) к парам", icon: "⚤", group: "adult" },
];

export const PRESET_STOPS: { id: string; label: string; icon: string }[] = [
  { id: "no_alcohol", label: "Без алкоголя", icon: "🚫🍷" },
  { id: "no_smoking", label: "Без курения", icon: "🚭" },
  { id: "no_photos", label: "Без фото/видео", icon: "📵" },
  { id: "one_on_one", label: "Только 1-на-1", icon: "👤" },
  { id: "strict_time", label: "Строго по времени", icon: "⏱" },
  { id: "no_substances", label: "Без веществ", icon: "⛔" },
  { id: "sober_only", label: "Только трезвая встреча", icon: "💧" },
  { id: "no_personal_data", label: "Без обмена контактами", icon: "🛡" },
];

export const CITIES: {
  name: string;
  nameEn: string;
  districts: string[];
  districtsEn: string[];
  center: [number, number];
}[] = [
  {
    name: "Ереван",
    nameEn: "Yerevan",
    districts: ["Кентрон", "Арабкир", "Давташен", "Аван", "Канакер-Зейтун", "Шенгавит"],
    districtsEn: ["Kentron", "Arabkir", "Davtashen", "Avan", "Kanaker-Zeytun", "Shengavit"],
    center: [40.1792, 44.4991],
  },
  {
    name: "Москва",
    nameEn: "Moscow",
    districts: ["Центр", "Патриаршие", "Китай-город", "Хамовники", "Арбат", "Сити", "Замоскворечье", "Север", "Юг"],
    districtsEn: ["Center", "Patriarch Ponds", "Kitay-Gorod", "Khamovniki", "Arbat", "City", "Zamoskvorechye", "North", "South"],
    center: [55.7558, 37.6173],
  },
  {
    name: "Санкт-Петербург",
    nameEn: "Saint Petersburg",
    districts: ["Центр", "Петроградка", "Васильевский", "Адмиралтейский", "Московский"],
    districtsEn: ["Center", "Petrogradka", "Vasilyevsky", "Admiralteysky", "Moskovsky"],
    center: [59.9343, 30.3351],
  },
  {
    name: "Тбилиси",
    nameEn: "Tbilisi",
    districts: ["Ваке", "Вера", "Сололаки", "Сабуртало", "Мтацминда"],
    districtsEn: ["Vake", "Vera", "Sololaki", "Saburtalo", "Mtatsminda"],
    center: [41.7151, 44.8271],
  },
];

export const DEFAULT_CITY = CITIES[0];

export function getCityMeta(name: string) {
  return CITIES.find((c) => c.name === name) ?? DEFAULT_CITY;
}

export function getCityLabel(name: string, locale: Locale = DEFAULT_LOCALE): string {
  const city = getCityMeta(name);
  return locale === "en" ? city.nameEn : city.name;
}

export function getDistrictLabel(
  cityName: string,
  district: string,
  locale: Locale = DEFAULT_LOCALE
): string {
  const city = getCityMeta(cityName);
  if (locale !== "en") return district;
  const index = city.districts.indexOf(district);
  return index >= 0 ? city.districtsEn[index] ?? district : district;
}

export const VERIFICATION_GESTURES = [
  "Покажи 2 пальца (знак V) у правого уха",
  "Коснись указательным пальцем кончика носа",
  "Покажи 3 пальца на уровне подбородка",
  "Подними большой палец вверх рядом с левой щекой",
  "Сложи пальцы в знак ОК у правого плеча",
];

export function getIntentionMeta(value: IntentionType, locale: Locale = DEFAULT_LOCALE) {
  const item = INTENTIONS.find((i) => i.value === value) ?? INTENTIONS[0];
  return {
    ...item,
    label: metaText("intention", item.value, "label", locale, item.label),
    shortLabel: metaText("intention", item.value, "short", locale, item.shortLabel),
    description: item.description
      ? metaText("intention", item.value, "description", locale, item.description)
      : undefined,
  };
}

export function getPlaceMeta(value: PlaceOption, locale: Locale = DEFAULT_LOCALE) {
  const item = PLACE_OPTIONS.find((p) => p.value === value) ?? PLACE_OPTIONS[2];
  return {
    ...item,
    label: metaText("place", item.value, "label", locale, item.label),
    shortLabel: metaText("place", item.value, "short", locale, item.shortLabel),
  };
}

export function getGenderMeta(value: Gender, locale: Locale = DEFAULT_LOCALE) {
  const item = GENDERS.find((g) => g.value === value) ?? GENDERS[5];
  return {
    ...item,
    label: metaText("gender", item.value, "label", locale, item.label),
    shortLabel: metaText("gender", item.value, "short", locale, item.shortLabel),
  };
}

export function getBodyTypeMeta(
  value: BodyType | null | undefined,
  locale: Locale = DEFAULT_LOCALE
) {
  if (!value) return null;
  const item = BODY_TYPES.find((b) => b.value === value);
  if (!item) return null;
  return {
    ...item,
    label: metaText("body", item.value, "label", locale, item.label),
    shortLabel: metaText("body", item.value, "short", locale, item.shortLabel),
  };
}

export function getPreferenceMeta(id: string, locale: Locale = DEFAULT_LOCALE) {
  const item = EXTENDED_PREFERENCES.find((p) => p.id === id);
  if (!item) return { id, label: id, icon: "✦", group: "vibe" as const };
  return {
    ...item,
    label: metaText("pref", id, "label", locale, item.label),
  };
}

export function getStopMeta(stop: string, locale: Locale = DEFAULT_LOCALE) {
  const preset = PRESET_STOPS.find((s) => s.id === stop || s.label === stop);
  if (!preset) return { id: stop, label: stop, icon: "⛔" };
  return {
    ...preset,
    label: metaText("stop", preset.id, "label", locale, preset.label),
  };
}

export function getIntimatePrivacyMeta(value: IntimatePrivacy, locale: Locale = DEFAULT_LOCALE) {
  const item = INTIMATE_PRIVACY_OPTIONS.find((o) => o.value === value) ?? INTIMATE_PRIVACY_OPTIONS[2];
  return {
    ...item,
    label: metaText("intimate", item.value, "label", locale, item.label),
    shortLabel: metaText("intimate", item.value, "short", locale, item.shortLabel),
    description: item.description
      ? metaText("intimate", item.value, "description", locale, item.description)
      : undefined,
  };
}

export function getPhotoPrivacyMeta(value: PhotoPrivacy, locale: Locale = DEFAULT_LOCALE) {
  const item = PHOTO_PRIVACY_OPTIONS.find((o) => o.value === value) ?? PHOTO_PRIVACY_OPTIONS[0];
  return {
    ...item,
    label: metaText("photo", item.value, "label", locale, item.label),
    shortLabel: metaText("photo", item.value, "short", locale, item.shortLabel),
    description: item.description
      ? metaText("photo", item.value, "description", locale, item.description)
      : undefined,
  };
}

export function getVerificationGestures(locale: Locale = DEFAULT_LOCALE): string[] {
  return VERIFICATION_GESTURES.map((gesture, index) => {
    const key = `gesture.${index}` as MessageKey;
    const translated = translate(locale, key);
    return translated === key ? gesture : translated;
  });
}

const LISTING_STATUS_LABELS: Record<ListingStatus, string> = {
  ACTIVE: "Активна",
  MATCHED: "Участник выбран",
  COMPLETED: "Завершена",
  CANCELLED: "Отменена",
  CANCELLED_AFTER_MATCH: "Отменена после выбора",
  EXPIRED_NO_APPLICANTS: "Истекла без откликов",
  EXPIRED_NO_SELECTION: "Истекла без выбора",
};

const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  PENDING: "Ждёт решения",
  SELECTED: "Вас выбрали",
  NOT_SELECTED: "Не выбран",
  DECLINED: "Отклонён",
  WITHDRAWN: "Отозван",
};

export function getListingStatusLabel(status: string, locale: Locale = DEFAULT_LOCALE): string {
  const key = `listingStatus.${status}` as MessageKey;
  const translated = translate(locale, key);
  return translated === key ? status : translated;
}

export function getApplicationStatusLabel(status: string, locale: Locale = DEFAULT_LOCALE): string {
  const key = `applicationStatus.${status}` as MessageKey;
  const translated = translate(locale, key);
  return translated === key ? status : translated;
}

/** Русские статусы оставлены как источник истины для старых вызовов. */
export const LISTING_STATUS_RU: Record<ListingStatus, string> = LISTING_STATUS_LABELS;
export const APPLICATION_STATUS_RU: Record<ApplicationStatus, string> = APPLICATION_STATUS_LABELS;
