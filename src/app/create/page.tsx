"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ShieldAlert, Clock } from "lucide-react";
import {
  CITIES,
  GENDERS,
  INTENTIONS,
  PLACE_OPTIONS,
  PRESET_STOPS,
  getGenderMeta,
  getIntentionMeta,
  getPlaceMeta,
  getStopMeta,
} from "@/lib/taxonomy";
import { MAX_LISTING_BODY_LENGTH } from "@/lib/domain/listing-lifecycle";
import { getIntentionTheme } from "@/lib/intention-theme";
import { useLocale } from "@/lib/i18n/LocaleProvider";

function toLocalDateTimeValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export default function CreateListingPage() {
  const router = useRouter();
  const { locale, t } = useLocale();
  const [isVerified, setIsVerified] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const defaultStart = new Date(Date.now() + 2 * 60 * 60 * 1000);

  const [form, setForm] = useState({
    intention: "COFFEE",
    placeOption: "NEUTRAL",
    targetGenders: ["WOMAN", "MAN", "NON_BINARY"] as string[],
    stops: ["no_photos"] as string[],
    city: "Ереван",
    district: "Кентрон",
    startsAt: toLocalDateTimeValue(defaultStart),
    selectionLeadMinutes: 60 as 30 | 60,
    body: "",
  });

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => {
        if (!data.user) return;
        setIsVerified(Boolean(data.user.isVerified));
        if (data.user.profile) {
          setForm((prev) => ({
            ...prev,
            city: data.user.profile.city || prev.city,
            district: data.user.profile.district || prev.district,
            placeOption: data.user.profile.hasPlace || prev.placeOption,
            targetGenders:
              data.user.profile.lookingForGenders?.length > 0
                ? data.user.profile.lookingForGenders
                : prev.targetGenders,
            stops: data.user.profile.stops ?? prev.stops,
          }));
        }
      })
      .catch(() => {});
  }, []);

  function toggleArray(key: "targetGenders" | "stops", value: string) {
    setForm((prev) => {
      const exists = prev[key].includes(value);
      return {
        ...prev,
        [key]: exists ? prev[key].filter((v) => v !== value) : [...prev[key], value],
      };
    });
  }

  function applyQuickTime(hoursFromNow: number) {
    const d = new Date(Date.now() + hoursFromNow * 60 * 60 * 1000);
    setForm((p) => ({ ...p, startsAt: toLocalDateTimeValue(d) }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    const cityObj = CITIES.find((c) => c.name === form.city);
    const res = await fetch("/api/listings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        startsAt: new Date(form.startsAt).toISOString(),
        lat: cityObj?.center[0] ?? null,
        lng: cityObj?.center[1] ?? null,
      }),
    });
    const json = await res.json();
    setSubmitting(false);
    if (!res.ok) {
      setError(json.error || t("create.error"));
      return;
    }
    router.push("/");
  }

  const cityMeta = CITIES.find((c) => c.name === form.city) ?? CITIES[0];

  if (!isVerified) {
    return (
      <div className="rounded-[26px] border border-black/[0.06] bg-white p-6 text-center">
        <ShieldAlert className="mx-auto h-9 w-9 text-[#111113]" />
        <h1 className="display-title mt-3 text-[24px] font-extrabold">
          {t("create.needVerification.title")}
        </h1>
        <p className="mt-1 text-xs text-[#665c68]">
          {t("create.needVerification.text")}
        </p>
        <Link
          href="/profile/verify"
          className="mt-4 inline-block rounded-full bg-[#111113] px-5 py-2.5 text-xs font-bold text-white"
        >
          {t("create.needVerification.action")}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <h1 className="display-title text-[30px] font-extrabold text-[#111113]">
          {t("create.title")}
        </h1>
        <p className="mt-1 text-xs text-[#665c68]">
          {t("create.subtitle", { max: MAX_LISTING_BODY_LENGTH })}
        </p>
      </div>

      {/* Format */}
      <div>
        <label className="text-xs font-semibold text-[#111113]">
          {t("create.format")}
        </label>
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {INTENTIONS.map((item) => {
            const meta = getIntentionMeta(item.value, locale);
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => setForm((p) => ({ ...p, intention: item.value }))}
                style={
                  form.intention === item.value
                    ? {
                        background: `${getIntentionTheme(item.value).orb}, ${getIntentionTheme(item.value).background}`,
                        color: getIntentionTheme(item.value).ink,
                      }
                    : undefined
                }
                className={`rounded-full px-2.5 py-2.5 text-xs transition active:scale-95 ${
                  form.intention === item.value
                    ? "font-extrabold shadow-sm"
                    : "border border-black/[0.06] bg-white font-medium text-[#52525B]"
                }`}
              >
                {item.icon} {meta.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Soft weto-style story textarea */}
      <div>
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-[#111113]">
            {t("create.description")}
          </label>
          <span className="text-[11px] text-[#665c68]">
            {form.body.length} / {MAX_LISTING_BODY_LENGTH}
          </span>
        </div>
        <textarea
          rows={4}
          maxLength={MAX_LISTING_BODY_LENGTH}
          value={form.body}
          onChange={(e) => setForm((p) => ({ ...p, body: e.target.value }))}
          placeholder={t("create.descriptionPlaceholder")}
          className="mt-1.5 w-full rounded-[22px] border border-black/[0.06] bg-white p-4 text-sm text-[#111113] placeholder:text-[#857a86] focus:bg-[#e9dde2] focus:outline-none"
          required
        />
      </div>

      {/* Time & Selection Deadline */}
      <div className="rounded-[22px] border border-black/[0.06] bg-white p-4 space-y-3">
        <div className="flex items-center justify-between">
          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111113]">
            <Clock className="h-3.5 w-3.5" /> {t("create.startTime")}
          </label>
          <div className="flex gap-1">
            {[
              { label: t("create.quick1"), h: 1.5 },
              { label: t("create.quick2"), h: 2 },
              { label: t("create.quick4"), h: 4 },
            ].map((q) => (
              <button
                key={q.h}
                type="button"
                onClick={() => applyQuickTime(q.h)}
                className="rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-[#111113] shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
              >
                {q.label}
              </button>
            ))}
          </div>
        </div>

        <input
          type="datetime-local"
          value={form.startsAt}
          onChange={(e) => setForm((p) => ({ ...p, startsAt: e.target.value }))}
          className="w-full rounded-2xl bg-white px-3.5 py-2.5 text-xs font-medium text-[#111113]"
          required
        />

        <div className="grid grid-cols-2 gap-1.5 rounded-full bg-white p-1">
          {([60, 30] as const).map((mins) => (
            <button
              key={mins}
              type="button"
              onClick={() => setForm((p) => ({ ...p, selectionLeadMinutes: mins }))}
              className={`rounded-full py-2 text-xs font-semibold transition ${
                form.selectionLeadMinutes === mins
                  ? "bg-[#111113] text-white"
                  : "text-[#71717A]"
              }`}
            >
              {t("create.selectionIn", {
                duration: mins === 60 ? t("create.hour1") : t("create.min30"),
              })}
            </button>
          ))}
        </div>
      </div>

      {/* Place & Target Genders */}
      <div className="space-y-3">
        <div>
          <label className="text-xs font-semibold text-[#111113]">
            {t("create.place")}
          </label>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5">
            {PLACE_OPTIONS.map((p) => {
              const meta = getPlaceMeta(p.value, locale);
              return (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, placeOption: p.value }))}
                  className={`rounded-full px-3 py-2 text-left text-xs font-medium ${
                    form.placeOption === p.value
                      ? "bg-[#111113] text-white"
                      : "border border-black/[0.06] bg-white text-[#52525B]"
                  }`}
                >
                  {p.icon} {meta.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-[#111113]">
            {t("create.waitingFor")}
          </label>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {GENDERS.map((g) => {
              const active = form.targetGenders.includes(g.value);
              return (
                <button
                  key={g.value}
                  type="button"
                  onClick={() => toggleArray("targetGenders", g.value)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                    active ? "bg-[#111113] text-white" : "border border-black/[0.06] bg-white text-[#52525B]"
                  }`}
                >
                  {g.icon} {getGenderMeta(g.value, locale).label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <select
            value={form.city}
            onChange={(e) => {
              const next = CITIES.find((c) => c.name === e.target.value) ?? CITIES[0];
              setForm((p) => ({ ...p, city: next.name, district: next.districts[0] }));
            }}
            className="rounded-2xl border border-black/[0.06] bg-white px-3.5 py-2.5 text-xs font-medium text-[#111113]"
          >
            {CITIES.map((c) => (
              <option key={c.name} value={c.name}>
                {locale === "en" ? c.nameEn : c.name}
              </option>
            ))}
          </select>
          <select
            value={form.district}
            onChange={(e) => setForm((p) => ({ ...p, district: e.target.value }))}
            className="rounded-2xl border border-black/[0.06] bg-white px-3.5 py-2.5 text-xs font-medium text-[#111113]"
          >
            {cityMeta.districts.map((d, i) => (
              <option key={d} value={d}>
                {locale === "en" ? cityMeta.districtsEn[i] ?? d : d}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-semibold text-[#111113]">
            {t("create.stops")}
          </label>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {PRESET_STOPS.map((s) => {
              const active = form.stops.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => toggleArray("stops", s.id)}
                  className={`rounded-full px-3 py-1.5 text-[11px] font-medium ${
                    active ? "bg-[#111113] text-white" : "border border-black/[0.06] bg-white text-[#52525B]"
                  }`}
                >
                  {s.icon} {getStopMeta(s.id, locale).label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {error && <p className="text-center text-xs text-[#E53935]">{error}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-full bg-[#111113] py-3.5 text-sm font-bold text-white transition active:scale-95 hover:bg-black disabled:opacity-50"
      >
        {submitting ? t("create.publishing") : t("create.publish")}
      </button>
    </form>
  );
}
