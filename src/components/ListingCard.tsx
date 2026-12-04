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
import { CountdownBadge } from "./CountdownBadge";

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
    <article className="space-y-2.5 border-b border-[#F1F1F4] pb-5">
      {/* Author header row (weto feed style: Leo Carter / Maya Chen) */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EFEFF2] text-xs font-bold text-[#111113]">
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
            <div className="flex items-center gap-1 text-sm font-semibold text-[#111113]">
              <span className="truncate">
                {item.author.displayName}
                {item.author.age ? `, ${item.author.age}` : ""}
              </span>
              <span className="text-xs text-[#86868B]">{authorGender.icon}</span>
              {item.author.isVerified && (
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#111113]" strokeWidth={2.2} />
              )}
              <span className="text-xs font-medium text-[#86868B]">
                · ★ {item.author.ratingAvg.toFixed(1)}
              </span>
            </div>
            <div className="truncate text-xs text-[#86868B]">
              {intention.icon} {intention.label} · {item.district}
              {item.distanceBucket ? ` · ${item.distanceBucket}` : ""}
            </div>
          </div>
        </div>

        <CountdownBadge targetIso={item.selectionDeadlineAt} prefix="" />
      </div>

      {/* Clean soft-surface card body (weto rounded-[22px] media/text container) */}
      <div className="rounded-[22px] bg-[#F7F7F9] p-4 space-y-3">
        {/* Compact monochrome icon pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-[#111113] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
            {intention.icon} {intention.shortLabel}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-[#111113] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
            {place.icon} {place.shortLabel}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-[#52525B] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
            Ищу: {item.targetGenders.map((g) => getGenderMeta(g).shortLabel).join(", ")}
          </span>
          {item.intention === "ADULT_18" && (
            <span className="rounded-full bg-[#111113] px-2.5 py-1 text-[10px] font-semibold text-white">
              18+
            </span>
          )}
        </div>

        {/* Listing body <= 500 chars */}
        <p className="whitespace-pre-line text-[14px] leading-relaxed text-[#18181B]">
          {item.body}
        </p>

        {/* Stops */}
        {item.stops.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {item.stops.slice(0, 4).map((stop) => {
              const meta = getStopMeta(stop);
              return (
                <span
                  key={stop}
                  className="rounded-full border border-[#E5E5EA] bg-white px-2.5 py-0.5 text-[11px] text-[#52525B]"
                >
                  {meta.icon} {meta.label}
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Minimalist bottom action row (like weto's ❤️ 43 💬 1 ↗ 5 row) */}
      <div className="flex items-center justify-between px-1 pt-0.5">
        <div className="flex items-center gap-4 text-xs text-[#71717A]">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            <span>В {startLabel}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Users className="h-3.5 w-3.5" />
            <span>{item.applicantsCount}</span>
          </span>
          <span className="text-[11px]">⚡{item.author.karmaScore}</span>
        </div>

        {item.isMine ? (
          <span className="rounded-full bg-[#F4F4F6] px-3.5 py-1.5 text-xs font-medium text-[#71717A]">
            Ваша карточка
          </span>
        ) : item.myApplication ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#F4F4F6] px-3.5 py-1.5 text-xs font-semibold text-[#111113]">
            <Check className="h-3.5 w-3.5" /> Отправлено
          </span>
        ) : (
          <button
            type="button"
            onClick={handleApply}
            disabled={applying}
            className="inline-flex items-center gap-1 rounded-full bg-[#111113] px-4 py-1.5 text-xs font-semibold text-white transition active:scale-95 hover:bg-black disabled:opacity-50"
          >
            {applying ? "..." : "Откликнуться"}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {error && <p className="px-1 text-xs text-[#E53935]">{error}</p>}
    </article>
  );
}
