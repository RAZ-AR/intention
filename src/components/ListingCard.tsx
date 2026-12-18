"use client";

import { useState } from "react";
import { Check, ShieldCheck, ArrowUpRight } from "lucide-react";
import type { Gender, IntentionType, PlaceOption } from "@prisma/client";
import {
  getCityLabel,
  getDistrictLabel,
  getGenderMeta,
  getIntentionMeta,
  getPlaceMeta,
  getStopMeta,
} from "@/lib/taxonomy";
import { getAura } from "@/lib/intention-theme";
import { useLocale } from "@/lib/i18n/LocaleProvider";
import { pluralCount } from "@/lib/i18n";
import { CountdownBadge, formatStartTime } from "./CountdownBadge";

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
  const { locale, t } = useLocale();

  const intention = getIntentionMeta(item.intention, locale);
  const place = getPlaceMeta(item.placeOption, locale);
  const authorGender = getGenderMeta(item.author.gender, locale);
  const aura = getAura(item.id, item.intention);
  const isAdult = item.intention === "ADULT_18";
  const alignEnd = aura.align === "end";
  const chipStyle = {
    backgroundColor: aura.chip,
    color: aura.ink,
    borderColor: aura.dark ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.55)",
  };

  const startLabel = formatStartTime(item.startsAt, locale);
  // Для «надписи» берём короткое имя: на открытке оно читается как слово, а не как категория
  const title = isAdult ? intention.label : intention.shortLabel;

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
      setError(json.error || t("common.retry"));
      return;
    }
    onApplied();
  }

  return (
    <article
      data-dark={aura.dark}
      className="aura-card rounded-[28px] p-5"
      style={{ background: aura.background, color: aura.ink }}
    >
      <div aria-hidden className="aura-orb" style={{ background: aura.orb }} />
      <div aria-hidden className="aura-grain" />

      <div className="relative z-[1]">
        {/* Автор и таймер */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border text-xs font-semibold"
              style={chipStyle}
            >
              {item.author.avatarUrl ? (
                <img
                  src={item.author.avatarUrl}
                  alt={item.author.displayName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="serif text-[17px] italic">
                  {item.author.displayName.slice(0, 1).toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1 text-[13px] font-semibold tracking-[-0.01em]">
                <span className="truncate">
                  {item.author.displayName}
                  {item.author.age ? `, ${item.author.age}` : ""}
                </span>
                <span className="text-xs" style={{ color: aura.muted }}>
                  {authorGender.icon}
                </span>
                {item.author.isVerified && (
                  <ShieldCheck
                    className="h-3.5 w-3.5 shrink-0"
                    strokeWidth={2.2}
                    aria-label={t("profile.verified")}
                  />
                )}
              </div>
              <div className="truncate text-[11px] font-medium" style={{ color: aura.muted }}>
                ★ {item.author.ratingAvg.toFixed(1)} · ⚡{item.author.karmaScore} ·{" "}
                {getDistrictLabel(item.city, item.district, locale)}
              </div>
            </div>
          </div>

          <CountdownBadge targetIso={item.selectionDeadlineAt} prefix="" onColor />
        </div>

        {/* Надпись на открытке: название и два затухающих эха */}
        <div
          className={`mt-10 flex flex-col ${alignEnd ? "items-end text-right" : "items-start text-left"}`}
          style={{ color: aura.accent }}
        >
          <h3 className="aura-echo max-w-full text-[46px]">{title}</h3>
          <span
            aria-hidden
            className={`aura-echo max-w-full text-[46px] ${alignEnd ? "pr-[0.45em]" : "pl-[0.45em]"}`}
            style={{ opacity: 0.5 }}
          >
            {title}
          </span>
          <span
            aria-hidden
            className={`aura-echo max-w-full text-[46px] ${alignEnd ? "pr-[0.9em]" : "pl-[0.9em]"}`}
            style={{ opacity: 0.22 }}
          >
            {title}
          </span>
        </div>

        {/* Когда и где — одной тихой строкой */}
        <p
          className={`mt-4 text-[11px] font-semibold uppercase tracking-[0.14em] ${alignEnd ? "text-right" : ""}`}
          style={{ color: aura.muted }}
        >
          {t("card.at", { time: startLabel })} · {place.shortLabel}
          {isAdult ? " · 18+" : ""}
        </p>

        <p className="mt-3 line-clamp-3 whitespace-pre-line text-[14px] leading-[1.5]">
          {item.body}
        </p>

        {/* Кого ищут и стопы */}
        <div className="mt-3.5 flex flex-wrap gap-1.5">
          <span className="rounded-full border px-2.5 py-1 text-[11px] font-medium" style={chipStyle}>
            {t("card.seeking", {
              genders: item.targetGenders
                .map((g) => getGenderMeta(g, locale).shortLabel)
                .join(", "),
            })}
          </span>
          {item.stops.slice(0, 2).map((stop) => {
            const meta = getStopMeta(stop, locale);
            return (
              <span
                key={stop}
                className="rounded-full border px-2.5 py-1 text-[11px] font-medium"
                style={chipStyle}
              >
                {meta.label}
              </span>
            );
          })}
        </div>

        {/* Действие */}
        <div className="mt-5 flex items-center justify-between gap-2">
          <span className="min-w-0 truncate text-[12px] font-medium" style={{ color: aura.muted }}>
            {item.distanceBucket ?? getCityLabel(item.city, locale)} ·{" "}
            {item.applicantsCount > 0
              ? pluralCount(locale, item.applicantsCount, {
                  one: "card.applicants.one",
                  few: "card.applicants.few",
                  many: "card.applicants.many",
                })
              : t("common.free")}
          </span>

          {item.isMine ? (
            <span
              className="shrink-0 rounded-full border px-4 py-2.5 text-[12px] font-semibold"
              style={chipStyle}
            >
              {t("card.mine")}
            </span>
          ) : item.myApplication ? (
            <span
              className="inline-flex shrink-0 items-center gap-1 rounded-full border px-4 py-2.5 text-[12px] font-semibold"
              style={chipStyle}
            >
              <Check className="h-3.5 w-3.5" strokeWidth={2.4} /> {t("card.sent")}
            </span>
          ) : (
            <button
              type="button"
              onClick={handleApply}
              disabled={applying}
              aria-busy={applying}
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-5 text-[12px] font-semibold transition duration-200 hover:-translate-y-px active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50"
              style={{
                backgroundColor: aura.actionBg,
                color: aura.actionInk,
                outlineColor: aura.actionBg,
              }}
            >
              {applying ? "…" : t("card.apply")}
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.4} />
            </button>
          )}
        </div>

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-2xl bg-white/80 px-3 py-2 text-[12px] font-semibold text-[#9F1D1D]"
          >
            {error}
          </p>
        )}
      </div>
    </article>
  );
}
