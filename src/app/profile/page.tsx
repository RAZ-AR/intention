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
} from "@/lib/taxonomy";
import { RATING_CRITERIA, type RatingCriterionKey } from "@/lib/domain/karma";

interface ProfilePayload {
  user: {
    id: string;
    isVerified: boolean;
    karmaScore: number;
    ratingAvg: number;
    ratingsCount: number;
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
  const [data, setData] = useState<ProfilePayload | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [customStop, setCustomStop] = useState("");
  const [uploading, setUploading] = useState<"public" | "hidden" | null>(null);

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
    city: "Москва",
    district: "Центр",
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
      setSavedMsg("Сохранено");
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
    return <div className="py-12 text-center text-xs text-[#86868B]">Загрузка профиля...</div>;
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
            <span>Пройти быстрый 4-шаговый онбординг</span>
          </div>
          <ArrowUpRight className="h-4 w-4" />
        </Link>
      )}

      {/* Trust & Reputation Summary */}
      <section className="tile-shadow rounded-[30px] bg-[#111113] p-5 text-white">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="display-title text-[26px] font-extrabold text-white">
              {form.displayName || "Мой профиль"}
            </h1>
            <div className="mt-2 flex items-center gap-2 text-xs font-medium text-white/70">
              {data.user.isVerified ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#111113]">
                  <ShieldCheck className="h-3 w-3" /> Верифицирован
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ff6b5e] px-2.5 py-0.5 text-[11px] font-bold text-white">
                  <ShieldAlert className="h-3 w-3" /> Без верификации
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
                Пройти <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            )}
            <Link
              href="/onboarding"
              className="text-[11px] font-medium text-white/55 underline hover:text-white"
            >
              Мастер анкеты
            </Link>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {RATING_CRITERIA.map((c) => (
            <div
              key={c.key}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px]"
            >
              <span className="font-bold text-white">
                {data.breakdown[c.key]?.toFixed(1) ?? "7.5"}
              </span>
              <span className="text-white/60">{c.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Public / Blurred Photos */}
      <section className="tile-shadow rounded-[26px] border border-black/[0.06] bg-white p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#111113]">
              Фото профиля ({data.user.photos.length}/4)
            </h2>
            <p className="text-[11px] text-[#86868B]">
              EXIF/GPS стираются, в ленте показывается размытая копия.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#111113] px-3.5 py-1.5 text-xs font-semibold text-white">
            <Camera className="h-3.5 w-3.5" />
            {uploading === "public" ? "..." : "Фото"}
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
              <img src={photo.url} alt="Фото профиля" className="h-full w-full object-cover" />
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
              <EyeOff className="h-4 w-4" /> Фото пока не добавлены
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
              {opt.icon} {opt.shortLabel}
            </button>
          ))}
        </div>
      </section>

      {/* Private Hidden Album */}
      <section className="tile-shadow rounded-[26px] border border-black/[0.06] bg-white p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#111113]">
              <Lock className="h-4 w-4" /> Скрытый альбом ({data.user.hiddenPhotos.length}/6)
            </h2>
            <p className="text-[11px] text-[#86868B]">
              Отправляете только вручную или по запросу в чате.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#f2ede4] px-3.5 py-1.5 text-xs font-semibold text-[#111113] hover:bg-[#e9e1d4]">
            <Camera className="h-3.5 w-3.5" />
            {uploading === "hidden" ? "..." : "Скрытое"}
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
            <div key={photo.id} className="relative aspect-square overflow-hidden rounded-2xl bg-[#f2ede4]">
              <img src={photo.url} alt="Скрытое фото" className="h-full w-full object-cover" />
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
              <Lock className="h-4 w-4" /> Скрытый альбом пуст
            </div>
          )}
        </div>
      </section>

      {/* Main Profile Form */}
      <form onSubmit={handleSave} className="tile-shadow space-y-4 rounded-[26px] border border-black/[0.06] bg-white p-4">
        <div className="grid grid-cols-3 gap-2.5">
          <div className="col-span-2">
            <label className="text-xs font-medium text-[#86868B]">Псевдоним</label>
            <input
              value={form.displayName}
              onChange={(e) => setForm((p) => ({ ...p, displayName: e.target.value }))}
              className="mt-1 w-full rounded-2xl bg-white px-4 py-2.5 text-sm text-[#111113]"
              required
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[#86868B]">Возраст</label>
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
          <div className="text-xs font-bold text-[#111113]">Параметры тела</div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] text-[#86868B]">Рост (см)</label>
              <input
                type="number"
                min={120}
                max={230}
                placeholder="175"
                value={form.heightCm}
                onChange={(e) => setForm((p) => ({ ...p, heightCm: e.target.value }))}
                className="mt-1 w-full rounded-xl bg-[#f2ede4] px-3 py-2 text-xs text-[#111113]"
              />
            </div>
            <div>
              <label className="text-[11px] text-[#86868B]">Вес (кг)</label>
              <input
                type="number"
                min={35}
                max={220}
                placeholder="68"
                value={form.weightKg}
                onChange={(e) => setForm((p) => ({ ...p, weightKg: e.target.value }))}
                className="mt-1 w-full rounded-xl bg-[#f2ede4] px-3 py-2 text-xs text-[#111113]"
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
                    : "bg-[#f2ede4] text-[#52525B]"
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>

          <div className="border-t border-[#F1F1F4] pt-3 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#111113]">
              <Lock className="h-3.5 w-3.5" /> Интимные параметры (опционально)
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] text-[#86868B]">Грудь</label>
                <select
                  value={form.chestSize}
                  onChange={(e) => setForm((p) => ({ ...p, chestSize: e.target.value }))}
                  className="mt-1 w-full rounded-xl bg-[#f2ede4] px-3 py-2 text-xs text-[#111113]"
                >
                  <option value="">Не указывать</option>
                  {CHEST_SIZES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] text-[#86868B]">Пенис (см)</label>
                <input
                  type="number"
                  min={6}
                  max={32}
                  placeholder="Не указывать"
                  value={form.penisSizeCm}
                  onChange={(e) => setForm((p) => ({ ...p, penisSizeCm: e.target.value }))}
                  className="mt-1 w-full rounded-xl bg-[#f2ede4] px-3 py-2 text-xs text-[#111113]"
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
                      : "bg-[#f2ede4] text-[#52525B]"
                  }`}
                >
                  {opt.icon} {opt.shortLabel}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-[#86868B]">Мой гендер</label>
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
                {g.icon} {g.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-[#86868B]">Кого ищу</label>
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
                  {g.icon} {g.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-[#86868B]">Форматы встреч</label>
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
                  {item.icon} {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-[#86868B]">
              Предпочтения (Secret Match)
            </label>
            <span className="text-[10px] text-[#86868B]">Видны только совпадения</span>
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
                  {pref.icon} {pref.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-[#86868B]">Место</label>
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
                {p.icon} {p.shortLabel}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-[#86868B]">Мои стопы / границы</label>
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
                  {s.icon} {s.label}
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex gap-2">
            <input
              value={customStop}
              onChange={(e) => setCustomStop(e.target.value)}
              placeholder="Свой стоп..."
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
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={form.district}
            onChange={(e) => setForm((p) => ({ ...p, district: e.target.value }))}
            className="rounded-2xl bg-white px-3.5 py-2.5 text-xs text-[#111113]"
          >
            {cityMeta.districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <textarea
          rows={2}
          maxLength={300}
          value={form.bio}
          onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
          placeholder="Коротко о себе (до 300 символов)..."
          className="w-full rounded-[20px] bg-white p-3.5 text-sm text-[#111113]"
        />

        <label className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 text-xs">
          <span>
            <strong className="text-[#111113]">🔞 Показывать 18+</strong>
            <span className="block text-[#86868B]">Подтверждаю, что мне 18+</span>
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
          {saving ? "Сохраняю..." : savedMsg || "Сохранить профиль"}
        </button>
      </form>
    </div>
  );
}
