"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Search, SlidersHorizontal, Plus } from "lucide-react";
import { GENDERS, INTENTIONS, PLACE_OPTIONS, getIntentionMeta } from "@/lib/taxonomy";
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
    <div className="space-y-4">
      {/* Weto-style top circular strip: soonest-expiring / live meetings */}
      {listings.length > 0 && (
        <div className="no-scrollbar flex gap-3.5 overflow-x-auto pb-1 pt-0.5">
          {listings.slice(0, 8).map((item) => {
            const meta = getIntentionMeta(item.intention);
            const active = intention === item.intention;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setIntention(active ? "" : item.intention)}
                className="flex shrink-0 flex-col items-center gap-1.5"
              >
                <div
                  className={`relative flex h-[60px] w-[60px] items-center justify-center rounded-full p-[2px] transition ${
                    active ? "ring-2 ring-[#111113]" : "ring-1 ring-black/10"
                  }`}
                >
                  <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-[#EFEFF2] text-base font-bold text-[#111113]">
                    {item.author.avatarUrl ? (
                      <img
                        src={item.author.avatarUrl}
                        alt={item.author.displayName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      item.author.displayName.slice(0, 1).toUpperCase()
                    )}
                  </div>
                  <span className="soft-shadow absolute -bottom-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-white text-[11px]">
                    {meta.icon}
                  </span>
                </div>
                <span className="max-w-[64px] truncate text-[11px] font-medium text-[#52525B]">
                  {item.author.displayName}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Clean search pill + filter circle */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A1A1AA]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Поиск по району, формату, тексту..."
            className="w-full rounded-full bg-[#F5F5F7] py-2.5 pl-10 pr-4 text-sm text-[#111113] placeholder:text-[#A1A1AA] focus:bg-[#EFEFF2] focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowFilters((s) => !s)}
          aria-label="Фильтры"
          className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition ${
            showFilters || activeFiltersCount > 0
              ? "bg-[#111113] text-white"
              : "bg-[#F5F5F7] text-[#111113] hover:bg-[#EAEAEF]"
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" />
          {activeFiltersCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#E53935] text-[10px] font-bold text-white">
              {activeFiltersCount}
            </span>
          )}
        </button>
      </div>

      {/* Minimalist monochrome intention pills */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
        <button
          type="button"
          onClick={() => setIntention("")}
          className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
            intention === ""
              ? "bg-[#111113] text-white"
              : "bg-[#F5F5F7] text-[#52525B] hover:bg-[#EAEAEF]"
          }`}
        >
          Все
        </button>
        {INTENTIONS.filter((i) => !i.adultOnly || includeAdult).map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setIntention(intention === item.value ? "" : item.value)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              intention === item.value
                ? "bg-[#111113] text-white"
                : "bg-[#F5F5F7] text-[#52525B] hover:bg-[#EAEAEF]"
            }`}
          >
            {item.icon} {item.shortLabel}
          </button>
        ))}
      </div>

      {/* Clean Filter Sheet */}
      {showFilters && (
        <div className="soft-shadow space-y-4 rounded-[24px] border border-[#F0F0F2] bg-white p-4 text-xs">
          <div>
            <div className="mb-2 font-semibold text-[#111113]">Место встречи</div>
            <div className="flex flex-wrap gap-1.5">
              {PLACE_OPTIONS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => setPlaceOption(placeOption === p.value ? "" : p.value)}
                  className={`rounded-full px-3 py-1.5 font-medium transition ${
                    placeOption === p.value
                      ? "bg-[#111113] text-white"
                      : "bg-[#F5F5F7] text-[#52525B]"
                  }`}
                >
                  {p.icon} {p.shortLabel}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 font-semibold text-[#111113]">Кого ищут</div>
            <div className="flex flex-wrap gap-1.5">
              {GENDERS.map((g) => (
                <button
                  key={g.value}
                  type="button"
                  onClick={() => setGender(gender === g.value ? "" : g.value)}
                  className={`rounded-full px-3 py-1.5 font-medium transition ${
                    gender === g.value
                      ? "bg-[#111113] text-white"
                      : "bg-[#F5F5F7] text-[#52525B]"
                  }`}
                >
                  {g.icon} {g.shortLabel}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between rounded-2xl bg-[#F6F6F8] px-3.5 py-2.5">
            <span className="font-medium text-[#111113]">
              🔞 Показать 18+ карточки <span className="text-[#86868B]">(подтверждаю 18+)</span>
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

      {/* Feed List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-48 animate-pulse rounded-[22px] bg-[#F5F5F7]" />
          ))}
        </div>
      ) : listings.length === 0 ? (
        <div className="rounded-[24px] bg-[#F7F7F9] p-8 text-center">
          <p className="text-base font-semibold text-[#111113]">
            Подходящих встреч сейчас нет
          </p>
          <p className="mt-1 text-xs text-[#86868B]">
            Создайте свою карточку за 30 секунд — отклики придут до дедлайна выбора.
          </p>
          <Link
            href="/create"
            className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#111113] px-5 py-2.5 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" /> Создать встречу
          </Link>
        </div>
      ) : (
        <div className="space-y-5 pt-1">
          {listings.map((item) => (
            <ListingCard key={item.id} item={item} onApplied={loadFeed} />
          ))}
        </div>
      )}
    </div>
  );
}
