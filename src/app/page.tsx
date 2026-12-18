"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Search, SlidersHorizontal, Plus, Sparkles } from "lucide-react";
import {
  GENDERS,
  INTENTIONS,
  PLACE_OPTIONS,
  getGenderMeta,
  getIntentionMeta,
  getPlaceMeta,
} from "@/lib/taxonomy";
import { ListingCard, type FeedListingItem } from "@/components/ListingCard";
import { getAura } from "@/lib/intention-theme";
import { useLocale } from "@/lib/i18n/LocaleProvider";

const AGE_OK_KEY = "intention_age_confirmed";

export default function FeedPage() {
  const { locale, t } = useLocale();
  const [listings, setListings] = useState<FeedListingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [intention, setIntention] = useState("");
  const [placeOption, setPlaceOption] = useState("");
  const [gender, setGender] = useState("");
  const [includeAdult, setIncludeAdult] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [adultGateOpen, setAdultGateOpen] = useState(false);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (intention) params.set("intention", intention);
    if (placeOption) params.set("placeOption", placeOption);
    if (gender) params.set("gender", gender);
    if (includeAdult) params.set("adult", "1");

    const res = await fetch(`/api/listings?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setListings(data.listings ?? []);
    }
    setLoading(false);
  }, [q, intention, placeOption, gender, includeAdult]);

  useEffect(() => {
    const t2 = setTimeout(loadFeed, 180);
    return () => clearTimeout(t2);
  }, [loadFeed]);

  // Соврал в прошлый раз — карточки всё равно скрыты, но гейт спросит снова.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.localStorage.getItem(AGE_OK_KEY) === "1") {
      setIncludeAdult(true);
    }
  }, []);

  function toggleAdult() {
    if (includeAdult) {
      setIncludeAdult(false);
      if (intention === "ADULT_18") setIntention("");
      return;
    }
    if (typeof window !== "undefined" && window.localStorage.getItem(AGE_OK_KEY) === "1") {
      setIncludeAdult(true);
      return;
    }
    setAdultGateOpen(true);
  }

  function confirmAdultAndClose() {
    window.localStorage.setItem(AGE_OK_KEY, "1");
    setAdultGateOpen(false);
    setIncludeAdult(true);
  }

  const activeFiltersCount = [placeOption, gender, includeAdult ? "1" : ""].filter(Boolean).length;

  return (
    <div className="space-y-5">
      {/* Редакционный герой вместо дублирующей ленты аватаров */}
      <section className="pt-1">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#665c68]">
          <Sparkles className="h-3 w-3" strokeWidth={2} />
          {t("feed.badge")}
        </span>
        <h1 className="display-title mt-2 text-[44px]">
          {t("feed.title.line1")}
          <br />
          <em className="pl-[0.6em] font-normal">{t("feed.title.line2")}</em>
        </h1>
        <p className="mt-2 max-w-[290px] text-xs leading-relaxed text-[#665c68]">
          {t("feed.subtitle")}
        </p>
      </section>

      {/* Поиск и фильтры */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#111113]/45" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("feed.searchPlaceholder")}
            className="w-full rounded-full border border-black/[0.06] bg-white py-3 pl-10 pr-4 text-sm text-[#111113] placeholder:text-[#857a86] focus:outline-none focus:ring-2 focus:ring-[#111113]/15"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowFilters((s) => !s)}
          aria-label={t("feed.filters")}
          className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition active:scale-95 ${
            showFilters || activeFiltersCount > 0
              ? "bg-[#111113] text-white"
              : "border border-black/[0.06] bg-white text-[#111113] hover:bg-[#f9f3f5]"
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" strokeWidth={2.2} />
          {activeFiltersCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#ff6b5e] text-[10px] font-bold text-white">
              {activeFiltersCount}
            </span>
          )}
        </button>
      </div>

      {/* Пилюли форматов */}
      <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
        <button
          type="button"
          onClick={() => setIntention("")}
          className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-bold transition active:scale-95 ${
            intention === ""
              ? "bg-[#111113] text-white"
              : "border border-black/[0.06] bg-white text-[#111113] hover:bg-[#f9f3f5]"
          }`}
        >
          {t("common.all")}
        </button>
        {INTENTIONS.filter((i) => !i.adultOnly || includeAdult).map((item) => {
          const meta = getIntentionMeta(item.value, locale);
          return (
            <button
              key={item.value}
              type="button"
              onClick={() => setIntention(intention === item.value ? "" : item.value)}
              className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-bold transition active:scale-95 ${
                intention === item.value
                  ? "bg-[#111113] text-white"
                  : "border border-black/[0.06] bg-white text-[#111113] hover:bg-[#f9f3f5]"
              }`}
            >
              {meta.icon} {meta.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Фильтры */}
      {showFilters && (
        <div className="tile-shadow space-y-4 rounded-[26px] border border-black/[0.06] bg-white p-4 text-xs">
          <div>
            <div className="mb-2 font-extrabold text-[#111113]">{t("feed.filter.place")}</div>
            <div className="flex flex-wrap gap-1.5">
              {PLACE_OPTIONS.map((p) => {
                const meta = getPlaceMeta(p.value, locale);
                return (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => setPlaceOption(placeOption === p.value ? "" : p.value)}
                    className={`rounded-full px-3 py-1.5 font-semibold transition ${
                      placeOption === p.value
                        ? "bg-[#111113] text-white"
                        : "bg-[#f3eaed] text-[#111113]"
                    }`}
                  >
                    {meta.icon} {meta.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-2 font-extrabold text-[#111113]">{t("feed.filter.who")}</div>
            <div className="flex flex-wrap gap-1.5">
              {GENDERS.map((g) => {
                const meta = getGenderMeta(g.value, locale);
                return (
                  <button
                    key={g.value}
                    type="button"
                    onClick={() => setGender(gender === g.value ? "" : g.value)}
                    className={`rounded-full px-3 py-1.5 font-semibold transition ${
                      gender === g.value
                        ? "bg-[#111113] text-white"
                        : "bg-[#f3eaed] text-[#111113]"
                    }`}
                  >
                    {meta.icon} {meta.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 rounded-2xl bg-[#f3eaed] px-3.5 py-2.5">
            <span className="font-semibold text-[#111113]">{t("feed.adultToggle")}</span>
            <input
              type="checkbox"
              checked={includeAdult}
              onChange={toggleAdult}
              className="h-4 w-4 shrink-0 accent-[#111113]"
            />
          </label>
        </div>
      )}

      {/* Лента */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-[340px] animate-pulse rounded-[28px]"
              style={{
                background:
                  "linear-gradient(170deg, rgba(255,255,255,0.7), rgba(246,214,224,0.6) 60%, rgba(214,226,245,0.6))",
              }}
            />
          ))}
        </div>
      ) : listings.length === 0 ? (
        (() => {
          const aura = getAura("empty-feed");
          return (
            <div
              className="aura-card rounded-[28px] p-6"
              style={{ background: aura.background, color: aura.ink }}
            >
              <div aria-hidden className="aura-orb" style={{ background: aura.orb }} />
              <div aria-hidden className="aura-grain" />
              <div className="relative z-[1]">
                <p className="display-title text-[32px] italic" style={{ color: aura.accent }}>
                  {t("feed.empty.title")}
                </p>
                <p
                  className="mt-2 max-w-[260px] text-[13px] leading-relaxed"
                  style={{ color: aura.muted }}
                >
                  {t("feed.empty.text")}
                </p>
                <Link
                  href="/create"
                  className="mt-5 inline-flex min-h-11 items-center gap-1.5 rounded-full px-5 text-xs font-semibold transition active:scale-95"
                  style={{ backgroundColor: aura.actionBg, color: aura.actionInk }}
                >
                  <Plus className="h-4 w-4" strokeWidth={2.4} /> {t("feed.empty.action")}
                </Link>
              </div>
            </div>
          );
        })()
      ) : (
        <div className="space-y-4">
          {listings.map((item) => (
            <ListingCard key={item.id} item={item} onApplied={loadFeed} />
          ))}
        </div>
      )}

      {/* Подтверждение возраста перед 18+ лентой */}
      {adultGateOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="age-gate-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 backdrop-blur-sm sm:items-center"
        >
          <div className="tile-shadow w-full max-w-sm rounded-[28px] bg-white p-5 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#f3eaed] text-xl">
              🔞
            </div>
            <h2 id="age-gate-title" className="display-title mt-3 text-[20px] font-extrabold">
              {t("gate.title")}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#665c68]">{t("gate.text")}</p>
            <div className="mt-4 space-y-2">
              <button
                type="button"
                onClick={confirmAdultAndClose}
                className="w-full rounded-full bg-[#111113] py-3 text-sm font-bold text-white transition active:scale-95"
              >
                {t("gate.yes")}
              </button>
              <button
                type="button"
                onClick={() => setAdultGateOpen(false)}
                className="w-full rounded-full bg-[#f3eaed] py-3 text-sm font-bold text-[#111113] transition active:scale-95"
              >
                {t("gate.no")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
