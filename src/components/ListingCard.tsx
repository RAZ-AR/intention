"use client";

import { useState } from "react";
import {
  Check,
  Clock,
  ShieldCheck,
  Users,
  ArrowUpRight,
} from "lucide-react";
import type { Gender, IntentionType, PlaceOption } from "@prisma/client";
import {
  getGenderMeta,
  getIntentionMeta,
  getPlaceMeta,
  getStopMeta,
} from "@/lib/taxonomy";
import { getIntentionTheme } from "@/lib/intention-theme";
import { CountdownBadge } from "./CountdownBadge";

function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
  return many;
}

export interface FeedListingItem {
  id: string;
  body: string;
  intention: IntentionType;
  placeOption: PlaceOption;
  targetGenders: Gender[];
  stops: string[];
  city: string;
  district: string;
  distanceBucket: string | null;
  startsAt: string;
  selectionLeadMinutes: number;
  selectionDeadlineAt: string;
  applicantsCount: number;
  isMine: boolean;
  myApplication: { id: string; status: string } | null;
  author: {
    id: string;
    displayName: string;
    age: number | null;
    gender: Gender;
    isVerified: boolean;
    karmaScore: number;
    ratingAvg: number;
    ratingsCount: number;
    avatarUrl: string | null;
    isBlurred: boolean;
  };
}

export function ListingCard({
  item,
  onApplied,
}: {
  item: FeedListingItem;
  onApplied: () => void;
}) {
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState("");

  const intention = getIntentionMeta(item.intention);
  const place = getPlaceMeta(item.placeOption);
  const authorGender = getGenderMeta(item.author.gender);
  const theme = getIntentionTheme(item.intention);
  const isAdult = item.intention === "ADULT_18";

  const startDate = new Date(item.startsAt);
  const startLabel = startDate.toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  });

  async function handleApply() {
    if (item.isMine || item.myApplication || applying) return;
    setApplying(true);
    setError("");
    const res = await fetch(`/api/listings/${item.id}/apply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const json = await res.json();
    setApplying(false);
    if (!res.ok) {
      setError(json.error || "Не удалось отправить запрос");
      return;
    }
    onApplied();
  }

  return (
    <article
      className="tile-shadow relative overflow-hidden rounded-[30px] p-4"
      style={{ backgroundColor: theme.bg, color: theme.ink }}
    >
      {/* Автор и таймер */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/45 text-xs font-extrabold">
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
          <div className="min-w-0">
            <div className="flex items-center gap-1 text-sm font-extrabold tracking-[-0.01em]">
              <span className="truncate">
                {item.author.displayName}
                {item.author.age ? `, ${item.author.age}` : ""}
              </span>
              <span className="text-xs opacity-70">{authorGender.icon}</span>
              {item.author.isVerified && (
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={2.4} />
              )}
            </div>
            <div className="truncate text-[11px] font-medium" style={{ color: theme.muted }}>
              ★ {item.author.ratingAvg.toFixed(1)} · ⚡{item.author.karmaScore} ·{" "}
              {item.district}
            </div>
          </div>
        </div>

        <CountdownBadge
          targetIso={item.selectionDeadlineAt}
          prefix=""
          onColor
        />
      </div>

      {/* Визуальный блок: органический медальон вместо приватного фото */}
      <div
        className="relative mt-3 h-[104px] overflow-hidden rounded-[24px]"
        style={{ backgroundColor: theme.blob }}
      >
        <div className="blob-shape absolute left-1/2 top-1/2 flex h-[84px] w-[84px] -translate-x-1/2 -translate-y-1/2 items-center justify-center bg-white/70 text-[34px] shadow-[0_8px_20px_rgba(70,50,20,0.10)]">
          {intention.icon}
        </div>
        <span
          className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold"
          style={{ backgroundColor: theme.soft, color: theme.ink }}
        >
          {place.icon} {place.shortLabel}
        </span>
        <span
          className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-bold text-[#111113] backdrop-blur"
        >
          <Clock className="h-3 w-3" strokeWidth={2.4} /> В {startLabel}
        </span>
        {isAdult && (
          <span className="absolute bottom-3 left-3 rounded-full bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#111113]">
            18+
          </span>
        )}
      </div>

      {/* Заголовок и текст */}
      <div className="mt-3 flex items-start justify-between gap-3">
        <h3 className="display-title text-[22px] font-extrabold">
          {intention.label}
        </h3>
        <span
          className="mt-1 shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold"
          style={{ backgroundColor: theme.soft, color: theme.ink }}
        >
          {item.applicantsCount > 0
            ? `${item.applicantsCount} ${plural(
                item.applicantsCount,
                "отклик",
                "отклика",
                "откликов"
              )}`
            : "Свободно"}
        </span>
      </div>

      <p className="mt-1.5 line-clamp-3 whitespace-pre-line text-[13px] leading-[1.45]">
        {item.body}
      </p>

      {/* Стопы и параметры */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        <span
          className="rounded-full bg-white/45 px-2.5 py-1 text-[10px] font-semibold"
          style={{ color: theme.ink }}
        >
          Ищу: {item.targetGenders.map((g) => getGenderMeta(g).shortLabel).join(", ")}
        </span>
        {item.stops.slice(0, 2).map((stop) => {
          const meta = getStopMeta(stop);
          return (
            <span
              key={stop}
              className="rounded-full bg-white/45 px-2.5 py-1 text-[10px] font-semibold"
              style={{ color: theme.ink }}
            >
              {meta.icon} {meta.label}
            </span>
          );
        })}
      </div>

      {/* Действие */}
      <div className="mt-3.5 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: theme.muted }}>
          <Users className="h-3.5 w-3.5" strokeWidth={2.2} />
          {item.distanceBucket ?? item.city}
        </span>

        {item.isMine ? (
          <span
            className="rounded-full px-3.5 py-2 text-[11px] font-bold"
            style={{ backgroundColor: theme.soft, color: theme.ink }}
          >
            Ваша карточка
          </span>
        ) : item.myApplication ? (
          <span
            className="inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-[11px] font-bold"
            style={{ backgroundColor: theme.soft, color: theme.ink }}
          >
            <Check className="h-3.5 w-3.5" strokeWidth={2.6} /> Отправлено
          </span>
        ) : (
          <button
            type="button"
            onClick={handleApply}
            disabled={applying}
            className="inline-flex items-center gap-1 rounded-full px-4 py-2 text-[11px] font-bold transition active:scale-95 disabled:opacity-50"
            style={{ backgroundColor: theme.actionBg, color: theme.actionInk }}
          >
            {applying ? "..." : "Откликнуться"}
            <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.6} />
          </button>
        )}
      </div>

      {error && <p className="mt-2 text-[11px] font-semibold text-[#B3261E]">{error}</p>}
    </article>
  );
}
