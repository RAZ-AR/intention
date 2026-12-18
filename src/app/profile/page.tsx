"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  ShieldAlert,
  Camera,
  Trash2,
  Save,
  Check,
  EyeOff,
  ArrowUpRight,
  Lock,
  Sparkles,
  Bell,
  Send,
} from "lucide-react";
import {
  BODY_TYPES,
  CHEST_SIZES,
  CITIES,
  EXTENDED_PREFERENCES,
  GENDERS,
  INTENTIONS,
  INTIMATE_PRIVACY_OPTIONS,
  PHOTO_PRIVACY_OPTIONS,
  PLACE_OPTIONS,
  PRESET_STOPS,
  getBodyTypeMeta,
  getGenderMeta,
  getIntentionMeta,
  getIntimatePrivacyMeta,
  getPhotoPrivacyMeta,
  getPlaceMeta,
  getPreferenceMeta,
  getStopMeta,
} from "@/lib/taxonomy";
import {
  RATING_CRITERIA,
  getRatingCriterionLabel,
  type RatingCriterionKey,
} from "@/lib/domain/karma";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { getDuskAura } from "@/lib/intention-theme";
import { useLocale } from "@/lib/i18n/LocaleProvider";

interface ProfilePayload {
  user: {
    id: string;
    isVerified: boolean;
    karmaScore: number;
    ratingAvg: number;
    ratingsCount: number;
    notificationsEnabled: boolean;
    telegramConnected: boolean;
    profile: {
      onboardingCompleted: boolean;
      displayName: string;
      age: number;
      gender: string;
      lookingForGenders: string[];
      intentions: string[];
      preferences: string[];
      hasPlace: string;
      stops: string[];
      bio: string;
      city: string;
      district: string;
      heightCm: number | null;
      weightKg: number | null;
      bodyType: string | null;
      chestSize: string | null;
      penisSizeCm: number | null;
      intimatePrivacy: string;
      photoPrivacy: string;
      showAdultContent: boolean;
    } | null;
    photos: { id: string; url: string; blurredUrl: string }[];
    hiddenPhotos: { id: string; url: string; blurredUrl: string }[];
  };
  breakdown: Record<RatingCriterionKey, number>;
}

export default function ProfilePage() {
  const { locale, t } = useLocale();
  const [data, setData] = useState<ProfilePayload | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [customStop, setCustomStop] = useState("");
  const [uploading, setUploading] = useState<"public" | "hidden" | null>(null);
  const [notificationsOn, setNotificationsOn] = useState(true);

  const [form, setForm] = useState({
    displayName: "",
    age: 25,
    gender: "WOMAN",
    lookingForGenders: ["MAN", "NON_BINARY"] as string[],
    intentions: ["COFFEE", "WALK"] as string[],
    preferences: [] as string[],
    hasPlace: "NEUTRAL",
    stops: [] as string[],
    bio: "",
    city: "Ереван",
    district: "Кентрон",
    heightCm: "",
    weightKg: "",
    bodyType: "",
    chestSize: "",
    penisSizeCm: "",
    intimatePrivacy: "ON_MATCH_ONLY",
    photoPrivacy: "BLUR_UNTIL_APPLY",
    showAdultContent: false,
  });

  async function load() {
    const res = await fetch("/api/profile");
    if (!res.ok) return;
    const json = (await res.json()) as ProfilePayload;
    setData(json);
    setNotificationsOn(json.user.notificationsEnabled ?? true);
    if (json.user.profile) {
      const p = json.user.profile;
      setForm({
        displayName: p.displayName,
        age: p.age,
        gender: p.gender,
        lookingForGenders: p.lookingForGenders,
        intentions: p.intentions,
        preferences: p.preferences ?? [],
        hasPlace: p.hasPlace,
        stops: p.stops,
        bio: p.bio,
        city: p.city,
        district: p.district,
        heightCm: p.heightCm ? String(p.heightCm) : "",
        weightKg: p.weightKg ? String(p.weightKg) : "",
        bodyType: p.bodyType ?? "",
        chestSize: p.chestSize ?? "",
        penisSizeCm: p.penisSizeCm ? String(p.penisSizeCm) : "",
        intimatePrivacy: p.intimatePrivacy ?? "ON_MATCH_ONLY",
        photoPrivacy: p.photoPrivacy,
        showAdultContent: p.showAdultContent,
      });
    }
  }

  useEffect(() => {
    load();
  }, []);

  function toggleInArray(
    key: "lookingForGenders" | "intentions" | "preferences" | "stops",
    value: string
  ) {
    setForm((prev) => {
      const exists = prev[key].includes(value);
      const next = exists ? prev[key].filter((v) => v !== value) : [...prev[key], value];
      return { ...prev, [key]: next };
    });
  }

  async function toggleNotifications(next: boolean) {
    setNotificationsOn(next);
    const res = await fetch("/api/profile/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationsEnabled: next }),
    }).catch(() => null);
    if (!res?.ok) setNotificationsOn(!next);
  }

  function addCustomStop() {
    const trimmed = customStop.trim();
    if (!trimmed || form.stops.includes(trimmed) || form.stops.length >= 12) return;
    setForm((prev) => ({ ...prev, stops: [...prev.stops, trimmed] }));
    setCustomStop("");
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg("");
    const cityObj = CITIES.find((c) => c.name === form.city);
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        heightCm: form.heightCm ? Number(form.heightCm) : null,
        weightKg: form.weightKg ? Number(form.weightKg) : null,
        bodyType: form.bodyType || null,
        chestSize: form.chestSize || null,
        penisSizeCm: form.penisSizeCm ? Number(form.penisSizeCm) : null,
        lat: cityObj?.center[0] ?? null,
        lng: cityObj?.center[1] ?? null,
      }),
    });
    setSaving(false);
    if (res.ok) {
      setSavedMsg(t("profile.saved"));
      load();
    }
  }

  async function handlePhotoUpload(
    e: React.ChangeEvent<HTMLInputElement>,
    isHidden: boolean
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(isHidden ? "hidden" : "public");
    const fd = new FormData();
    fd.append("file", file);
    fd.append("isHidden", isHidden ? "true" : "false");
    await fetch("/api/profile/photos", { method: "POST", body: fd });
    setUploading(null);
    e.target.value = "";
    load();
  }

  async function handlePhotoDelete(id: string) {
    await fetch(`/api/profile/photos?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    load();
  }

  const cityMeta = CITIES.find((c) => c.name === form.city) ?? CITIES[0];

  if (!data) {
    return (
      <div className="py-12 text-center text-xs text-[#86868B]">{t("profile.loading")}</div>
    );
  }

  return (
    <div className="space-y-5">
      {!data.user.profile?.onboardingCompleted && (
        <Link
          href="/onboarding"
          className="flex items-center justify-between rounded-[22px] bg-[#111113] px-4 py-3.5 text-white"
        >
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Sparkles className="h-4 w-4" />
            <span>{t("profile.onboardingCta")}</span>
          </div>
          <ArrowUpRight className="h-4 w-4" />
        </Link>
      )}

      {/* Trust & Reputation Summary */}
      <section
        data-dark="true"
        className="aura-card rounded-[28px] p-5 text-white"
        style={{ background: getDuskAura(data.user.id).background }}
      >
        <div aria-hidden className="aura-orb" style={{ background: getDuskAura(data.user.id).orb }} />
        <div aria-hidden className="aura-grain" />
        <div className="relative z-[1] flex items-start justify-between gap-3">
          <div>
            <h1 className="display-title text-[34px] italic text-white">
              {form.displayName || t("profile.myProfile")}
            </h1>
            <div className="mt-2 flex items-center gap-2 text-xs font-medium text-white/70">
              {data.user.isVerified ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#111113]">
                  <ShieldCheck className="h-3 w-3" /> {t("profile.verified")}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ff6b5e] px-2.5 py-0.5 text-[11px] font-bold text-white">
                  <ShieldAlert className="h-3 w-3" /> {t("profile.notVerified")}
                </span>
              )}
              <span>★ {data.user.ratingAvg.toFixed(1)}</span>
              <span>·</span>
              <span>⚡{data.user.karmaScore}</span>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1.5">
            {!data.user.isVerified && (
              <Link
                href="/profile/verify"
                className="inline-flex items-center gap-1 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#111113]"
              >
                {t("profile.verify")} <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            )}
            <Link
              href="/onboarding"
              className="text-[11px] font-medium text-white/75 underline hover:text-white"
            >
              {t("profile.wizard")}
            </Link>
          </div>
        </div>

        <div className="relative z-[1] mt-4 flex flex-wrap gap-1.5">
          {RATING_CRITERIA.map((c) => (
            <div
              key={c.key}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px]"
            >
              <span className="font-bold text-white">
                {data.breakdown[c.key]?.toFixed(1) ?? "7.5"}
              </span>
              <span className="text-white/75">{getRatingCriterionLabel(c.key, locale)}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Язык интерфейса */}
      <section className="tile-shadow rounded-[26px] border border-black/[0.06] bg-white p-4">
        <LanguageSwitcher />
      </section>

      {/* Весточки в Telegram */}
      <section className="tile-shadow space-y-3 rounded-[26px] border border-black/[0.06] bg-white p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#111113] text-white">
              {data.user.telegramConnected ? <Send className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
            </span>
            <h2 className="text-sm font-bold text-[#111113]">{t("profile.telegram")}</h2>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#111113]">
            <span>{t("profile.telegramOn")}</span>
            <input
              type="checkbox"
              checked={notificationsOn}
              onChange={(e) => toggleNotifications(e.target.checked)}
              className="h-4 w-4 accent-[#111113]"
            />
          </label>
        </div>
        <p className="text-[11px] leading-relaxed text-[#86868B]">
          {notificationsOn ? t("profile.telegramHint") : t("profile.telegramOffHint")}
        </p>
        {!data.user.telegramConnected && (
          <p className="rounded-2xl bg-[#f3eaed] px-3.5 py-2.5 text-[11px] font-medium text-[#52525B]">
            {t("profile.telegramNotConnected")}
          </p>
        )}
      </section>

      {/* Public / Blurred Photos */}
      <section className="tile-shadow rounded-[26px] border border-black/[0.06] bg-white p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#111113]">
              {t("profile.photos", { count: data.user.photos.length })}
            </h2>
            <p className="text-[11px] text-[#86868B]">
              {t("profile.photosHint")}
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#111113] px-3.5 py-1.5 text-xs font-semibold text-white">
            <Camera className="h-3.5 w-3.5" />
            {uploading === "public" ? "..." : t("profile.photo")}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handlePhotoUpload(e, false)}
              disabled={uploading !== null}
            />
          </label>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {data.user.photos.map((photo) => (
            <div key={photo.id} className="relative aspect-square overflow-hidden rounded-2xl bg-white">
              <img
                src={photo.url}
                alt={t("profile.photoAlt")}
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => handlePhotoDelete(photo.id)}
                className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-[#111113] hover:text-[#E53935]"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))}
          {data.user.photos.length === 0 && (
            <div className="col-span-4 flex items-center justify-center gap-2 rounded-2xl border border-dashed border-[#DFDFE4] py-4 text-xs text-[#86868B]">
              <EyeOff className="h-4 w-4" /> {t("profile.noPhotos")}
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {PHOTO_PRIVACY_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setForm((p) => ({ ...p, photoPrivacy: opt.value }))}
              className={`rounded-full px-2 py-2 text-center text-[11px] font-semibold transition ${
                form.photoPrivacy === opt.value
                  ? "bg-[#111113] text-white"
                  : "bg-white text-[#52525B]"
              }`}
            >
              {opt.icon} {getPhotoPrivacyMeta(opt.value, locale).shortLabel}
            </button>
          ))}
        </div>
      </section>

      {/* Private Hidden Album */}
      <section className="tile-shadow rounded-[26px] border border-black/[0.06] bg-white p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#111113]">
              <Lock className="h-4 w-4" />{" "}
              {t("profile.hiddenAlbum", { count: data.user.hiddenPhotos.length })}
            </h2>
            <p className="text-[11px] text-[#86868B]">
              {t("profile.hiddenHint")}
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#f3eaed] px-3.5 py-1.5 text-xs font-semibold text-[#111113] hover:bg-[#e9dde2]">
            <Camera className="h-3.5 w-3.5" />
            {uploading === "hidden" ? "..." : t("profile.hidden")}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handlePhotoUpload(e, true)}
              disabled={uploading !== null}
            />
          </label>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {data.user.hiddenPhotos.map((photo) => (
            <div key={photo.id} className="relative aspect-square overflow-hidden rounded-2xl bg-[#f3eaed]">
              <img
                src={photo.url}
                alt={t("profile.hiddenPhotoAlt")}
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => handlePhotoDelete(photo.id)}
                className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-[#111113] hover:text-[#E53935]"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))}
          {data.user.hiddenPhotos.length === 0 && (
            <div className="col-span-4 flex items-center justify-center gap-2 rounded-2xl border border-dashed border-[#DFDFE4] py-4 text-xs text-[#86868B]">
              <Lock className="h-4 w-4" /> {t("profile.hiddenEmpty")}
            </div>
          )}
        </div>
      </section>

      {/* Main Profile Form */}
      <form onSubmit={handleSave} className="tile-shadow space-y-4 rounded-[26px] border border-black/[0.06] bg-white p-4">
        <div className="grid grid-cols-3 gap-2.5">
          <div className="col-span-2">
            <label className="text-xs font-medium text-[#86868B]">{t("profile.nickname")}</label>
            <input
              value={form.displayName}
              onChange={(e) => setForm((p) => ({ ...p, displayName: e.target.value }))}
              className="mt-1 w-full rounded-2xl bg-white px-4 py-2.5 text-sm text-[#111113]"
              required
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[#86868B]">{t("profile.age")}</label>
            <input
              type="number"
              min={18}
              max={99}
              value={form.age}
              onChange={(e) => setForm((p) => ({ ...p, age: Number(e.target.value) }))}
              className="mt-1 w-full rounded-2xl bg-white px-4 py-2.5 text-sm text-[#111113]"
              required
            />
          </div>
        </div>

        {/* Physical & Gated Intimate Parameters */}
        <div className="space-y-3 rounded-[20px] bg-white p-3.5">
          <div className="text-xs font-bold text-[#111113]">{t("profile.bodyParams")}</div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] text-[#86868B]">{t("profile.height")}</label>
              <input
                type="number"
                min={120}
                max={230}
                placeholder="175"
                value={form.heightCm}
                onChange={(e) => setForm((p) => ({ ...p, heightCm: e.target.value }))}
                className="mt-1 w-full rounded-xl bg-[#f3eaed] px-3 py-2 text-xs text-[#111113]"
              />
            </div>
            <div>
              <label className="text-[11px] text-[#86868B]">{t("profile.weight")}</label>
              <input
                type="number"
                min={35}
                max={220}
                placeholder="68"
                value={form.weightKg}
                onChange={(e) => setForm((p) => ({ ...p, weightKg: e.target.value }))}
                className="mt-1 w-full rounded-xl bg-[#f3eaed] px-3 py-2 text-xs text-[#111113]"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {BODY_TYPES.map((b) => (
              <button
                key={b.value}
                type="button"
                onClick={() =>
                  setForm((p) => ({ ...p, bodyType: p.bodyType === b.value ? "" : b.value }))
                }
                className={`rounded-full px-3 py-1 text-[11px] font-medium ${
                  form.bodyType === b.value
                    ? "bg-[#111113] text-white"
                    : "bg-[#f3eaed] text-[#52525B]"
                }`}
              >
                {getBodyTypeMeta(b.value, locale)?.label}
              </button>
            ))}
          </div>

          <div className="border-t border-[#F1F1F4] pt-3 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#111113]">
              <Lock className="h-3.5 w-3.5" /> {t("profile.intimate")}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] text-[#86868B]">{t("profile.chest")}</label>
                <select
                  value={form.chestSize}
                  onChange={(e) => setForm((p) => ({ ...p, chestSize: e.target.value }))}
                  className="mt-1 w-full rounded-xl bg-[#f3eaed] px-3 py-2 text-xs text-[#111113]"
                >
                  <option value="">{t("profile.notSpecified")}</option>
                  {CHEST_SIZES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] text-[#86868B]">{t("profile.penis")}</label>
                <input
                  type="number"
                  min={6}
                  max={32}
                  placeholder={t("profile.notSpecified")}
                  value={form.penisSizeCm}
                  onChange={(e) => setForm((p) => ({ ...p, penisSizeCm: e.target.value }))}
                  className="mt-1 w-full rounded-xl bg-[#f3eaed] px-3 py-2 text-xs text-[#111113]"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1">
              {INTIMATE_PRIVACY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, intimatePrivacy: opt.value }))}
                  className={`rounded-full px-2 py-1.5 text-[10px] font-semibold ${
                    form.intimatePrivacy === opt.value
                      ? "bg-[#111113] text-white"
                      : "bg-[#f3eaed] text-[#52525B]"
                  }`}
                >
                  {opt.icon} {getIntimatePrivacyMeta(opt.value, locale).shortLabel}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-[#86868B]">{t("profile.myGender")}</label>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {GENDERS.map((g) => (
              <button
                key={g.value}
                type="button"
                onClick={() => setForm((p) => ({ ...p, gender: g.value }))}
                className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                  form.gender === g.value ? "bg-[#111113] text-white" : "bg-white text-[#52525B]"
                }`}
              >
                {g.icon} {getGenderMeta(g.value, locale).label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-[#86868B]">{t("profile.lookingFor")}</label>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {GENDERS.map((g) => {
              const active = form.lookingForGenders.includes(g.value);
              return (
                <button
                  key={g.value}
                  type="button"
                  onClick={() => toggleInArray("lookingForGenders", g.value)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                    active ? "bg-[#111113] text-white" : "bg-white text-[#52525B]"
                  }`}
                >
                  {g.icon} {getGenderMeta(g.value, locale).label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-[#86868B]">{t("profile.formats")}</label>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {INTENTIONS.map((item) => {
              const active = form.intentions.includes(item.value);
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => toggleInArray("intentions", item.value)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                    active ? "bg-[#111113] text-white" : "bg-white text-[#52525B]"
                  }`}
                >
                  {item.icon} {getIntentionMeta(item.value, locale).label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-[#86868B]">
              {t("profile.secretMatch")}
            </label>
            <span className="text-[10px] text-[#86868B]">{t("profile.secretMatchHint")}</span>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {EXTENDED_PREFERENCES.map((pref) => {
              const active = form.preferences.includes(pref.id);
              return (
                <button
                  key={pref.id}
                  type="button"
                  onClick={() => toggleInArray("preferences", pref.id)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                    active ? "bg-[#111113] text-white" : "bg-white text-[#52525B]"
                  }`}
                >
                  {pref.icon} {getPreferenceMeta(pref.id, locale).label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-[#86868B]">{t("profile.place")}</label>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5">
            {PLACE_OPTIONS.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, hasPlace: p.value }))}
                className={`rounded-full px-3 py-2 text-left text-xs font-medium ${
                  form.hasPlace === p.value ? "bg-[#111113] text-white" : "bg-white text-[#52525B]"
                }`}
              >
                {p.icon} {getPlaceMeta(p.value, locale).shortLabel}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-[#86868B]">{t("profile.myStops")}</label>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {PRESET_STOPS.map((s) => {
              const active = form.stops.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => toggleInArray("stops", s.id)}
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    active ? "bg-[#111113] text-white" : "bg-white text-[#52525B]"
                  }`}
                >
                  {s.icon} {getStopMeta(s.id, locale).label}
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex gap-2">
            <input
              value={customStop}
              onChange={(e) => setCustomStop(e.target.value)}
              placeholder={t("profile.customStop")}
              className="flex-1 rounded-full bg-white px-3.5 py-1.5 text-xs text-[#111113]"
            />
            <button
              type="button"
              onClick={addCustomStop}
              className="rounded-full bg-[#111113] px-4 py-1.5 text-xs font-semibold text-white"
            >
              +
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <select
            value={form.city}
            onChange={(e) => {
              const nextCity = CITIES.find((c) => c.name === e.target.value) ?? CITIES[0];
              setForm((p) => ({
                ...p,
                city: nextCity.name,
                district: nextCity.districts[0],
              }));
            }}
            className="rounded-2xl bg-white px-3.5 py-2.5 text-xs text-[#111113]"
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
            className="rounded-2xl bg-white px-3.5 py-2.5 text-xs text-[#111113]"
          >
            {cityMeta.districts.map((d, i) => (
              <option key={d} value={d}>
                {locale === "en" ? cityMeta.districtsEn[i] ?? d : d}
              </option>
            ))}
          </select>
        </div>

        <textarea
          rows={2}
          maxLength={300}
          value={form.bio}
          onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
          placeholder={t("profile.bioPlaceholder")}
          className="w-full rounded-[20px] bg-white p-3.5 text-sm text-[#111113]"
        />

        <label className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 text-xs">
          <span>
            <strong className="text-[#111113]">{t("profile.adult")}</strong>
            <span className="block text-[#86868B]">{t("profile.adultHint")}</span>
          </span>
          <input
            type="checkbox"
            checked={form.showAdultContent}
            onChange={(e) => setForm((p) => ({ ...p, showAdultContent: e.target.checked }))}
            className="h-4 w-4 accent-[#111113]"
          />
        </label>

        <button
          type="submit"
          disabled={saving}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-[#111113] py-3.5 text-sm font-semibold text-white transition active:scale-95 hover:bg-black disabled:opacity-50"
        >
          {savedMsg ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
          {saving ? t("profile.saving") : savedMsg || t("profile.save")}
        </button>
      </form>
    </div>
  );
}
