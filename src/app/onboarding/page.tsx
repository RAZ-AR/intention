"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, Camera, Lock, ShieldCheck } from "lucide-react";
import {
  BODY_TYPES,
  CHEST_SIZES,
  CITIES,
  EXTENDED_PREFERENCES,
  GENDERS,
  INTENTIONS,
  INTIMATE_PRIVACY_OPTIONS,
  PLACE_OPTIONS,
  PRESET_STOPS,
  getBodyTypeMeta,
  getGenderMeta,
  getIntentionMeta,
  getIntimatePrivacyMeta,
  getPlaceMeta,
  getPreferenceMeta,
  getStopMeta,
} from "@/lib/taxonomy";
import { useLocale } from "@/lib/i18n/LocaleProvider";

export default function OnboardingPage() {
  const router = useRouter();
  const { locale, t } = useLocale();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<"public" | "hidden" | null>(null);
  const [publicPhotos, setPublicPhotos] = useState<{ id: string; url: string }[]>([]);
  const [hiddenPhotos, setHiddenPhotos] = useState<{ id: string; url: string }[]>([]);
  const [isVerified, setIsVerified] = useState(false);

  const [form, setForm] = useState({
    displayName: "",
    age: 25,
    gender: "WOMAN",
    lookingForGenders: ["MAN", "NON_BINARY"] as string[],
    city: "Ереван",
    district: "Кентрон",
    hasPlace: "NEUTRAL",
    intentions: ["COFFEE", "WALK"] as string[],
    preferences: [] as string[],
    stops: ["no_photos"] as string[],
    heightCm: "",
    weightKg: "",
    bodyType: "",
    chestSize: "",
    penisSizeCm: "",
    intimatePrivacy: "ON_MATCH_ONLY",
    photoPrivacy: "BLUR_UNTIL_APPLY",
    showAdultContent: false,
    bio: "",
  });

  async function loadProfile() {
    const res = await fetch("/api/profile");
    if (!res.ok) return;
    const data = await res.json();
    setIsVerified(Boolean(data.user?.isVerified));
    setPublicPhotos(data.user?.photos ?? []);
    setHiddenPhotos(data.user?.hiddenPhotos ?? []);
    const p = data.user?.profile;
    if (p) {
      setForm({
        displayName: p.displayName ?? "",
        age: p.age ?? 25,
        gender: p.gender ?? "WOMAN",
        lookingForGenders: p.lookingForGenders ?? ["MAN"],
        city: p.city ?? "Ереван",
        district: p.district ?? "Кентрон",
        hasPlace: p.hasPlace ?? "NEUTRAL",
        intentions: p.intentions ?? ["COFFEE"],
        preferences: p.preferences ?? [],
        stops: p.stops ?? [],
        heightCm: p.heightCm ? String(p.heightCm) : "",
        weightKg: p.weightKg ? String(p.weightKg) : "",
        bodyType: p.bodyType ?? "",
        chestSize: p.chestSize ?? "",
        penisSizeCm: p.penisSizeCm ? String(p.penisSizeCm) : "",
        intimatePrivacy: p.intimatePrivacy ?? "ON_MATCH_ONLY",
        photoPrivacy: p.photoPrivacy ?? "BLUR_UNTIL_APPLY",
        showAdultContent: Boolean(p.showAdultContent),
        bio: p.bio ?? "",
      });
    }
  }

  useEffect(() => {
    loadProfile();
  }, []);

  function toggleArray(
    key: "lookingForGenders" | "intentions" | "preferences" | "stops",
    value: string
  ) {
    setForm((prev) => {
      const exists = prev[key].includes(value);
      return {
        ...prev,
        [key]: exists ? prev[key].filter((v) => v !== value) : [...prev[key], value],
      };
    });
  }

  async function uploadPhoto(e: React.ChangeEvent<HTMLInputElement>, isHidden: boolean) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(isHidden ? "hidden" : "public");
    const fd = new FormData();
    fd.append("file", file);
    fd.append("isHidden", isHidden ? "true" : "false");
    await fetch("/api/profile/photos", { method: "POST", body: fd });
    setUploading(null);
    e.target.value = "";
    loadProfile();
  }

  async function finishOnboarding(goVerify: boolean) {
    setSaving(true);
    const cityObj = CITIES.find((c) => c.name === form.city);
    await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        onboardingCompleted: true,
        displayName: form.displayName.trim() || t("onboarding.defaultName"),
        age: Number(form.age) || 25,
        gender: form.gender,
        lookingForGenders:
          form.lookingForGenders.length > 0 ? form.lookingForGenders : ["WOMAN", "MAN"],
        intentions: form.intentions.length > 0 ? form.intentions : ["COFFEE"],
        preferences: form.preferences,
        hasPlace: form.hasPlace,
        stops: form.stops,
        bio: form.bio,
        city: form.city,
        district: form.district,
        lat: cityObj?.center[0] ?? null,
        lng: cityObj?.center[1] ?? null,
        heightCm: form.heightCm ? Number(form.heightCm) : null,
        weightKg: form.weightKg ? Number(form.weightKg) : null,
        bodyType: form.bodyType || null,
        chestSize: form.chestSize || null,
        penisSizeCm: form.penisSizeCm ? Number(form.penisSizeCm) : null,
        intimatePrivacy: form.intimatePrivacy,
        photoPrivacy: form.photoPrivacy,
        showAdultContent: form.showAdultContent,
      }),
    });
    setSaving(false);
    router.push(goVerify && !isVerified ? "/profile/verify" : "/");
  }

  const cityMeta = CITIES.find((c) => c.name === form.city) ?? CITIES[0];

  return (
    /* Weto middle screen: dark atmospheric top cap -> pure white rounded-t-[32px] sheet */
    <div className="fixed inset-0 z-20 mx-auto min-h-screen max-w-md overflow-y-auto bg-[#111214]">
      {/* Dark top header */}
      <div className="flex items-center justify-between px-5 pb-10 pt-5 text-white">
        <button
          type="button"
          onClick={() => (step > 0 ? setStep((s) => s - 1) : router.push("/"))}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
          aria-label={t("common.back")}
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <span className="text-[19px] font-extrabold tracking-[-0.04em] text-white">
          intention
        </span>

        <button
          type="button"
          onClick={() => finishOnboarding(false)}
          className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-white/20"
        >
          {t("common.skip")}
        </button>
      </div>

      {/* Pure White Sheet */}
      <div className="-mt-4 min-h-[calc(100dvh-5rem)] rounded-t-[32px] bg-white px-5 pb-10 pt-6 text-[#111113]">
        {/* Subtle progress dots */}
        <div className="mb-6 flex justify-center gap-1.5">
          {[0, 1, 2, 3].map((idx) => (
            <span
              key={idx}
              className={`h-1.5 rounded-full transition-all ${
                idx === step ? "w-7 bg-[#111113]" : idx < step ? "w-3 bg-[#111113]/50" : "w-3 bg-[#E5E5EA]"
              }`}
            />
          ))}
        </div>

        {/* STEP 1 */}
        {step === 0 && (
          <div className="space-y-5">
            <div className="text-center">
              <h1 className="display-title text-[24px] font-extrabold">{t("onboarding.step1.title")}</h1>
              <p className="mt-1 text-xs text-[#665c68]">
                {t("onboarding.step1.text")}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="col-span-2">
                <label className="text-xs font-medium text-[#665c68]">{t("onboarding.nickname")}</label>
                <input
                  value={form.displayName}
                  onChange={(e) => setForm((p) => ({ ...p, displayName: e.target.value }))}
                  placeholder={t("onboarding.nicknamePlaceholder")}
                  className="mt-1 w-full rounded-2xl bg-[#f3eaed] px-4 py-3 text-sm font-medium text-[#111113] focus:outline-none focus:ring-2 focus:ring-[#111113]/15"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[#665c68]">{t("onboarding.age")}</label>
                <input
                  type="number"
                  min={18}
                  max={99}
                  value={form.age}
                  onChange={(e) => setForm((p) => ({ ...p, age: Number(e.target.value) }))}
                  className="mt-1 w-full rounded-2xl bg-[#f3eaed] px-4 py-3 text-sm font-medium text-[#111113] focus:outline-none focus:ring-2 focus:ring-[#111113]/15"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-[#665c68]">{t("onboarding.myGender")}</label>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {GENDERS.map((g) => (
                  <button
                    key={g.value}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, gender: g.value }))}
                    className={`rounded-full px-3.5 py-2 text-xs font-medium transition ${
                      form.gender === g.value
                        ? "bg-[#111113] text-white"
                        : "bg-[#f3eaed] text-[#52525B]"
                    }`}
                  >
                    {g.icon} {getGenderMeta(g.value, locale).label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-[#665c68]">{t("onboarding.lookingFor")}</label>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {GENDERS.map((g) => {
                  const active = form.lookingForGenders.includes(g.value);
                  return (
                    <button
                      key={g.value}
                      type="button"
                      onClick={() => toggleArray("lookingForGenders", g.value)}
                      className={`rounded-full px-3.5 py-2 text-xs font-medium transition ${
                        active ? "bg-[#111113] text-white" : "bg-[#f3eaed] text-[#52525B]"
                      }`}
                    >
                      {g.icon} {getGenderMeta(g.value, locale).label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={form.city}
                onChange={(e) => {
                  const next = CITIES.find((c) => c.name === e.target.value) ?? CITIES[0];
                  setForm((p) => ({ ...p, city: next.name, district: next.districts[0] }));
                }}
                className="rounded-2xl bg-[#f3eaed] px-3.5 py-3 text-xs font-medium text-[#111113]"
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
                className="rounded-2xl bg-[#f3eaed] px-3.5 py-3 text-xs font-medium text-[#111113]"
              >
                {cityMeta.districts.map((d, i) => (
                  <option key={d} value={d}>
                    {locale === "en" ? cityMeta.districtsEn[i] ?? d : d}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* STEP 2 */}
        {step === 1 && (
          <div className="space-y-5">
            <div className="text-center">
              <h1 className="display-title text-[22px] font-bold">{t("onboarding.step2.title")}</h1>
              <p className="mt-1 text-xs text-[#665c68]">
                {t("onboarding.step2.text")}
              </p>
            </div>

            <div>
              <label className="text-xs font-medium text-[#665c68]">{t("onboarding.formats")}</label>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {INTENTIONS.map((item) => {
                  const active = form.intentions.includes(item.value);
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => toggleArray("intentions", item.value)}
                      className={`rounded-full px-2.5 py-2 text-xs font-medium ${
                        active ? "bg-[#111113] text-white" : "bg-[#f3eaed] text-[#52525B]"
                      }`}
                    >
                      {item.icon} {getIntentionMeta(item.value, locale).shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-[#665c68]">{t("onboarding.hasPlace")}</label>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {PLACE_OPTIONS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, hasPlace: p.value }))}
                    className={`rounded-full px-3 py-2 text-left text-xs font-medium ${
                      form.hasPlace === p.value
                        ? "bg-[#111113] text-white"
                        : "bg-[#f3eaed] text-[#52525B]"
                    }`}
                  >
                    {p.icon} {getPlaceMeta(p.value, locale).shortLabel}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-[#665c68]">
                {t("onboarding.secretMatch")}
              </label>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {EXTENDED_PREFERENCES.map((pref) => {
                  const active = form.preferences.includes(pref.id);
                  return (
                    <button
                      key={pref.id}
                      type="button"
                      onClick={() => toggleArray("preferences", pref.id)}
                      className={`rounded-full px-3 py-1.5 text-[11px] font-medium ${
                        active ? "bg-[#111113] text-white" : "bg-[#f3eaed] text-[#52525B]"
                      }`}
                    >
                      {pref.icon} {getPreferenceMeta(pref.id, locale).label}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-center justify-between rounded-2xl bg-[#f3eaed] px-4 py-3 text-xs font-medium">
              <span>{t("onboarding.adultToggle")}</span>
              <input
                type="checkbox"
                checked={form.showAdultContent}
                onChange={(e) => setForm((p) => ({ ...p, showAdultContent: e.target.checked }))}
                className="h-4 w-4 accent-[#111113]"
              />
            </label>
          </div>
        )}

        {/* STEP 3 */}
        {step === 2 && (
          <div className="space-y-5">
            <div className="text-center">
              <h1 className="display-title text-[22px] font-bold">{t("onboarding.step3.title")}</h1>
              <p className="mt-1 text-xs text-[#665c68]">
                {t("onboarding.step3.text")}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-xs font-medium text-[#665c68]">{t("onboarding.height")}</label>
                <input
                  type="number"
                  min={120}
                  max={230}
                  placeholder="175"
                  value={form.heightCm}
                  onChange={(e) => setForm((p) => ({ ...p, heightCm: e.target.value }))}
                  className="mt-1 w-full rounded-2xl bg-[#f3eaed] px-4 py-2.5 text-sm text-[#111113]"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[#665c68]">{t("onboarding.weight")}</label>
                <input
                  type="number"
                  min={35}
                  max={220}
                  placeholder="68"
                  value={form.weightKg}
                  onChange={(e) => setForm((p) => ({ ...p, weightKg: e.target.value }))}
                  className="mt-1 w-full rounded-2xl bg-[#f3eaed] px-4 py-2.5 text-sm text-[#111113]"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-[#665c68]">{t("onboarding.bodyType")}</label>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {BODY_TYPES.map((b) => (
                  <button
                    key={b.value}
                    type="button"
                    onClick={() =>
                      setForm((p) => ({ ...p, bodyType: p.bodyType === b.value ? "" : b.value }))
                    }
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium ${
                      form.bodyType === b.value
                        ? "bg-[#111113] text-white"
                        : "bg-[#f3eaed] text-[#52525B]"
                    }`}
                  >
                    {getBodyTypeMeta(b.value, locale)?.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-[22px] bg-[#f3eaed] p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#111113]">
                <Lock className="h-3.5 w-3.5" /> {t("onboarding.intimateTitle")}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-[#665c68]">{t("onboarding.chest")}</label>
                  <select
                    value={form.chestSize}
                    onChange={(e) => setForm((p) => ({ ...p, chestSize: e.target.value }))}
                    className="mt-1 w-full rounded-xl bg-white px-3 py-2 text-xs font-medium text-[#111113]"
                  >
                    <option value="">{t("onboarding.notSpecified")}</option>
                    {CHEST_SIZES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] text-[#665c68]">{t("onboarding.penis")}</label>
                  <input
                    type="number"
                    min={6}
                    max={32}
                    placeholder={t("onboarding.notSpecified")}
                    value={form.penisSizeCm}
                    onChange={(e) => setForm((p) => ({ ...p, penisSizeCm: e.target.value }))}
                    className="mt-1 w-full rounded-xl bg-white px-3 py-2 text-xs font-medium text-[#111113]"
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
                        : "bg-white text-[#52525B]"
                    }`}
                  >
                    {opt.icon} {getIntimatePrivacyMeta(opt.value, locale).shortLabel}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-[#665c68]">{t("onboarding.myStops")}</label>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {PRESET_STOPS.map((s) => {
                  const active = form.stops.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => toggleArray("stops", s.id)}
                      className={`rounded-full px-3 py-1.5 text-[11px] font-medium ${
                        active ? "bg-[#111113] text-white" : "bg-[#f3eaed] text-[#52525B]"
                      }`}
                    >
                      {s.icon} {getStopMeta(s.id, locale).label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* STEP 4 */}
        {step === 3 && (
          <div className="space-y-5">
            <div className="text-center">
              <h1 className="display-title text-[22px] font-bold">{t("onboarding.step4.title")}</h1>
              <p className="mt-1 text-xs text-[#665c68]">
                {t("onboarding.step4.text")}
              </p>
            </div>

            <div className="rounded-[22px] bg-[#f3eaed] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold">{t("onboarding.profilePhotos", { count: publicPhotos.length })}</div>
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#111113] px-3.5 py-1.5 text-xs font-semibold text-white">
                  <Camera className="h-3.5 w-3.5" />
                  {uploading === "public" ? "..." : t("onboarding.upload")}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => uploadPhoto(e, false)}
                  />
                </label>
              </div>
              {publicPhotos.length > 0 && (
                <div className="grid grid-cols-4 gap-2">
                  {publicPhotos.map((p) => (
                    <img
                      key={p.id}
                      src={p.url}
                      alt={t("onboarding.photoAlt")}
                      className="aspect-square rounded-2xl object-cover"
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-[22px] border border-[#E5E5EA] bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#111113]">
                    <Lock className="h-3.5 w-3.5" /> {t("onboarding.hiddenAlbum", { count: hiddenPhotos.length })}
                  </div>
                  <div className="text-[11px] text-[#665c68]">
                    {t("onboarding.hiddenHint")}
                  </div>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#f3eaed] px-3.5 py-1.5 text-xs font-semibold text-[#111113]">
                  <Camera className="h-3.5 w-3.5" />
                  {uploading === "hidden" ? "..." : t("onboarding.hidden")}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => uploadPhoto(e, true)}
                  />
                </label>
              </div>
              {hiddenPhotos.length > 0 && (
                <div className="grid grid-cols-4 gap-2">
                  {hiddenPhotos.map((p) => (
                    <img
                      key={p.id}
                      src={p.url}
                      alt={t("onboarding.hiddenPhotoAlt")}
                      className="aspect-square rounded-2xl object-cover"
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Solid Black Pill CTA (weto signature) */}
        <div className="mt-8 flex flex-col items-center gap-2.5">
          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="w-full max-w-[260px] rounded-full bg-[#111113] py-3.5 text-sm font-semibold text-white transition active:scale-95 hover:bg-black"
            >
              {t("onboarding.next")}
            </button>
          ) : (
            <>
              {!isVerified && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => finishOnboarding(true)}
                  className="flex w-full max-w-[280px] items-center justify-center gap-2 rounded-full bg-[#111113] py-3.5 text-sm font-semibold text-white"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {saving ? t("onboarding.saving") : t("onboarding.finishVerify")}
                </button>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={() => finishOnboarding(false)}
                className={`w-full max-w-[280px] rounded-full py-3 text-xs font-semibold ${
                  isVerified
                    ? "bg-[#111113] text-white"
                    : "bg-[#f3eaed] text-[#52525B]"
                }`}
              >
                {saving ? t("onboarding.saving") : isVerified ? t("onboarding.saveAndGo") : t("onboarding.later")}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
