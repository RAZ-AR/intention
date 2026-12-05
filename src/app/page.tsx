"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Search, SlidersHorizontal, Plus, Sparkles } from "lucide-react";
import { GENDERS, INTENTIONS, PLACE_OPTIONS } from "@/lib/taxonomy";
import { ListingCard, type FeedListingItem } from "@/components/ListingCard";

export default function FeedPage() {
  const [listings, setListings] = useState<FeedListingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [intention, setIntention] = useState("");
  const [placeOption, setPlaceOption] = useState("");
  const [gender, setGender] = useState("");
  const [includeAdult, setIncludeAdult] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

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
    const t = setTimeout(loadFeed, 180);
    return () => clearTimeout(t);
  }, [loadFeed]);

  const activeFiltersCount = [placeOption, gender, includeAdult ? "1" : ""].filter(Boolean).length;

  return (
    <div className="space-y-5">
      {/* Редакционный герой вместо дублирующей ленты аватаров */}
      <section className="pt-1">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.06] bg-white/70 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#111113]">
          <Sparkles className="h-3 w-3" strokeWidth={2.4} />
          Спонтанно · конфиденциально
        </span>
        <h1 className="display-title mt-2.5 text-[34px] font-extrabold">
          Сбежим от
          <br />
          обычного?
        </h1>
        <p className="mt-2 max-w-[290px] text-xs leading-relaxed text-[#6b665e]">
          Встречи с чётким намерением и дедлайном выбора. Без переписок на неделю.
        </p>
      </section>

      {/* Поиск и фильтры */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#111113]/45" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Район, формат, текст..."
            className="w-full rounded-full border border-black/[0.06] bg-white py-3 pl-10 pr-4 text-sm text-[#111113] placeholder:text-[#8a857c] focus:outline-none focus:ring-2 focus:ring-[#111113]/15"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowFilters((s) => !s)}
          aria-label="Фильтры"
          className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition active:scale-95 ${
            showFilters || activeFiltersCount > 0
              ? "bg-[#111113] text-white"
              : "border border-black/[0.06] bg-white text-[#111113] hover:bg-[#f7f3ec]"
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
              : "border border-black/[0.06] bg-white text-[#111113] hover:bg-[#f7f3ec]"
          }`}
        >
          Все
        </button>
        {INTENTIONS.filter((i) => !i.adultOnly || includeAdult).map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setIntention(intention === item.value ? "" : item.value)}
            className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-bold transition active:scale-95 ${
              intention === item.value
                ? "bg-[#111113] text-white"
                : "border border-black/[0.06] bg-white text-[#111113] hover:bg-[#f7f3ec]"
            }`}
          >
            {item.icon} {item.shortLabel}
          </button>
        ))}
      </div>

      {/* Фильтры */}
      {showFilters && (
        <div className="tile-shadow space-y-4 rounded-[26px] border border-black/[0.06] bg-white p-4 text-xs">
          <div>
            <div className="mb-2 font-extrabold text-[#111113]">Место встречи</div>
            <div className="flex flex-wrap gap-1.5">
              {PLACE_OPTIONS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => setPlaceOption(placeOption === p.value ? "" : p.value)}
                  className={`rounded-full px-3 py-1.5 font-semibold transition ${
                    placeOption === p.value
                      ? "bg-[#111113] text-white"
                      : "bg-[#f2ede4] text-[#111113]"
                  }`}
                >
                  {p.icon} {p.shortLabel}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 font-extrabold text-[#111113]">Кого ищут</div>
            <div className="flex flex-wrap gap-1.5">
              {GENDERS.map((g) => (
                <button
                  key={g.value}
                  type="button"
                  onClick={() => setGender(gender === g.value ? "" : g.value)}
                  className={`rounded-full px-3 py-1.5 font-semibold transition ${
                    gender === g.value
                      ? "bg-[#111113] text-white"
                      : "bg-[#f2ede4] text-[#111113]"
                  }`}
                >
                  {g.icon} {g.shortLabel}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between rounded-2xl bg-[#f2ede4] px-3.5 py-2.5">
            <span className="font-semibold text-[#111113]">
              🔞 Показать 18+ карточки <span className="text-[#6b665e]">(подтверждаю 18+)</span>
            </span>
            <input
              type="checkbox"
              checked={includeAdult}
              onChange={(e) => {
                setIncludeAdult(e.target.checked);
                if (!e.target.checked && intention === "ADULT_18") setIntention("");
              }}
              className="h-4 w-4 accent-[#111113]"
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
              className="h-[268px] animate-pulse rounded-[30px] bg-white/60"
            />
          ))}
        </div>
      ) : listings.length === 0 ? (
        <div className="tile-shadow rounded-[30px] bg-[#c9ee72] p-6 text-[#14180a]">
          <p className="display-title text-[22px] font-extrabold">
            Пока никого рядом
          </p>
          <p className="mt-1.5 max-w-[260px] text-xs leading-relaxed text-[#46521f]">
            Создайте карточку за 30 секунд — отклики придут до дедлайна выбора.
          </p>
          <Link
            href="/create"
            className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#14180a] px-5 py-2.5 text-xs font-bold text-white transition active:scale-95"
          >
            <Plus className="h-4 w-4" strokeWidth={2.6} /> Создать встречу
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {listings.map((item) => (
            <ListingCard key={item.id} item={item} onApplied={loadFeed} />
          ))}
        </div>
      )}
    </div>
  );
}
