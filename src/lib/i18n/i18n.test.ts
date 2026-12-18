import { describe, expect, it } from "vitest";
import { LOCALES, detectLocale, normalizeLocale } from "./config";
import { messages } from "./messages";
import { pluralCount, translate } from "./index";

describe("i18n", () => {
  it("у каждого языка одинаковый набор ключей", () => {
    const ruKeys = Object.keys(messages.ru).sort();
    for (const locale of LOCALES) {
      expect(Object.keys(messages[locale]).sort()).toEqual(ruKeys);
    }
  });

  it("подставляет переменные", () => {
    expect(translate("ru", "card.at", { time: "18:30" })).toContain("18:30");
    expect(translate("en", "card.at", { time: "18:30" })).toBe("At 18:30");
  });

  it("переводит счётчики откликов по правилам языка", () => {
    expect(pluralCount("ru", 1, { one: "card.applicants.one", few: "card.applicants.few", many: "card.applicants.many" })).toBe("1 отклик");
    expect(pluralCount("ru", 3, { one: "card.applicants.one", few: "card.applicants.few", many: "card.applicants.many" })).toBe("3 отклика");
    expect(pluralCount("ru", 11, { one: "card.applicants.one", few: "card.applicants.few", many: "card.applicants.many" })).toBe("11 откликов");
    expect(pluralCount("en", 1, { one: "card.applicants.one", few: "card.applicants.few", many: "card.applicants.many" })).toBe("1 request");
    expect(pluralCount("en", 2, { one: "card.applicants.one", few: "card.applicants.few", many: "card.applicants.many" })).toBe("2 requests");
  });

  it("выбирает язык по устройству, затем по заголовку браузера", () => {
    expect(detectLocale("en-GB", "ru-RU,ru;q=0.9")).toBe("en");
    expect(detectLocale("ru-RU", "en-US,en;q=0.9")).toBe("ru");
    expect(detectLocale(null, "en-US,en;q=0.9")).toBe("en");
    expect(detectLocale(null, null)).toBe("ru");
    expect(normalizeLocale("de-DE")).toBeNull();
  });
});
