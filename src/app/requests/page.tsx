"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  X,
  MessageSquare,
  ShieldCheck,
  Send,
  ArrowUpRight,
} from "lucide-react";
import {
  getApplicationStatusLabel,
  getBodyTypeMeta,
  getGenderMeta,
  getIntentionMeta,
  getListingStatusLabel,
  getPlaceMeta,
  getPreferenceMeta,
  getStopMeta,
} from "@/lib/taxonomy";
import { MAX_AUTHOR_QUESTIONS } from "@/lib/domain/listing-lifecycle";
import { getIntentionTheme } from "@/lib/intention-theme";
import { CountdownBadge } from "@/components/CountdownBadge";
import type { BodyType, Gender, IntentionType, PlaceOption } from "@prisma/client";

interface PreMsg {
  id: string;
  role: "AUTHOR_QUESTION" | "APPLICANT_ANSWER";
  questionIndex: number;
  body: string;
}

interface IncomingApplication {
  id: string;
  status: string;
  authorQuestionsCount: number;
  sharedPreferences?: string[];
  messages: PreMsg[];
  applicant: {
    id: string;
    isVerified: boolean;
    karmaScore: number;
    ratingAvg: number;
    photos: { id: string; url: string }[];
    profile: {
      displayName: string;
      age: number;
      gender: Gender;
      hasPlace: PlaceOption;
      stops: string[];
      bio: string;
      heightCm?: number | null;
      weightKg?: number | null;
      bodyType?: BodyType | null;
      chestSize?: string | null;
      penisSizeCm?: number | null;
    } | null;
  };
}

interface MyListing {
  id: string;
  body: string;
  intention: IntentionType;
  status: string;
  startsAt: string;
  selectionDeadlineAt: string;
  chat: { id: string; status: string } | null;
  applications: IncomingApplication[];
}

interface OutgoingApplication {
  id: string;
  status: string;
  authorQuestionsCount: number;
  messages: PreMsg[];
  listing: {
    id: string;
    body: string;
    intention: IntentionType;
    startsAt: string;
    selectionDeadlineAt: string;
    chat: { id: string; status: string } | null;
    author: {
      isVerified: boolean;
      ratingAvg: number;
      avatarUrl: string | null;
      profile: { displayName: string; age: number } | null;
    };
  };
}

export default function RequestsPage() {
  const [tab, setTab] = useState<"incoming" | "outgoing">("incoming");
  const [myListings, setMyListings] = useState<MyListing[]>([]);
  const [myApplications, setMyApplications] = useState<OutgoingApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [errorByApp, setErrorByApp] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const res = await fetch("/api/requests");
    if (res.ok) {
      const data = await res.json();
      setMyListings(data.myListings ?? []);
      setMyApplications(data.myApplications ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function sendQuestionOrAnswer(appId: string) {
    const text = (drafts[appId] ?? "").trim();
    if (!text) return;
    setErrorByApp((e) => ({ ...e, [appId]: "" }));
    const res = await fetch(`/api/applications/${appId}/questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: text }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorByApp((e) => ({ ...e, [appId]: json.error || "Ошибка отправки" }));
      return;
    }
    setDrafts((d) => ({ ...d, [appId]: "" }));
    load();
  }

  async function selectApplicant(appId: string) {
    const confirmed = window.confirm(
      "Выбрать этого участника? Остальные отклики будут отклонены, отменить выбор нельзя."
    );
    if (!confirmed) return;
    const res = await fetch(`/api/applications/${appId}/select`, { method: "POST" });
    const json = await res.json();
    if (!res.ok) {
      setErrorByApp((e) => ({ ...e, [appId]: json.error || "Не удалось выбрать" }));
      return;
    }
    load();
  }

  async function declineOrWithdraw(appId: string, mode: "decline" | "withdraw") {
    const confirmed = window.confirm(
      mode === "decline"
        ? "Отклонить этот отклик? Человек получит уведомление, вернуть отклик нельзя."
        : "Отозвать свой отклик? Вернуть его нельзя."
    );
    if (!confirmed) return;
    await fetch(`/api/applications/${appId}/select`, { method: "DELETE" });
    load();
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 rounded-full border border-black/[0.06] bg-white p-1 text-xs font-semibold">
        <button
          type="button"
          onClick={() => setTab("incoming")}
          className={`rounded-full py-2 transition ${
            tab === "incoming" ? "bg-[#111113] text-white" : "text-[#71717A]"
          }`}
        >
          Мои карточки ({myListings.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("outgoing")}
          className={`rounded-full py-2 transition ${
            tab === "outgoing" ? "bg-[#111113] text-white" : "text-[#71717A]"
          }`}
        >
          Мои отклики ({myApplications.length})
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="h-40 animate-pulse rounded-[26px] bg-white/60" />
          ))}
        </div>
      ) : tab === "incoming" ? (
        myListings.length === 0 ? (
          <div className="rounded-[26px] border border-dashed border-black/15 bg-white/50 p-6 text-center text-xs text-[#6b665e]">
            У вас пока нет активных карточек.{" "}
            <Link href="/create" className="font-semibold text-[#111113] underline">
              Создать встречу
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {myListings.map((listing) => {
              const intention = getIntentionMeta(listing.intention);
              const theme = getIntentionTheme(listing.intention);
              return (
                <section
                  key={listing.id}
                  className="tile-shadow rounded-[26px] border border-black/[0.06] bg-white p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-sm font-extrabold text-[#111113]">
                      <span
                        className="flex h-8 w-8 items-center justify-center rounded-full text-base"
                        style={{ backgroundColor: theme.bg, color: theme.ink }}
                      >
                        {intention.icon}
                      </span>
                      {intention.label}
                    </h2>
                    {listing.status === "ACTIVE" ? (
                      <CountdownBadge targetIso={listing.selectionDeadlineAt} />
                    ) : listing.chat ? (
                      <Link
                        href={`/chats/${listing.chat.id}`}
                        className="inline-flex items-center gap-1 rounded-full bg-[#111113] px-3 py-1 text-xs font-semibold text-white"
                      >
                        Чат <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    ) : (
                      <span className="text-xs text-[#86868B]">
                        {getListingStatusLabel(listing.status)}
                      </span>
                    )}
                  </div>

                  <p className="line-clamp-2 text-xs text-[#52525B]">{listing.body}</p>

                  {listing.applications.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[#D7D7DC] p-3 text-center text-xs text-[#86868B]">
                      Пока нет откликов
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {listing.applications.map((app) => {
                        const prof = app.applicant.profile;
                        const remainingQ = MAX_AUTHOR_QUESTIONS - app.authorQuestionsCount;
                        return (
                          <div
                            key={app.id}
                            className="rounded-[20px] bg-[#f7f3ec] p-3.5 space-y-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5">
                                {app.applicant.photos[0] ? (
                                  <img
                                    src={app.applicant.photos[0].url}
                                    alt={prof?.displayName || "Кандидат"}
                                    className="h-10 w-10 rounded-full object-cover"
                                  />
                                ) : (
                                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EFEFF2] text-xs font-bold text-[#111113]">
                                    {(prof?.displayName || "?").slice(0, 1)}
                                  </div>
                                )}
                                <div>
                                  <div className="flex items-center gap-1 text-sm font-semibold text-[#111113]">
                                    <span>
                                      {prof?.displayName || "Участник"}
                                      {prof?.age ? `, ${prof.age}` : ""}
                                    </span>
                                    {prof && (
                                      <span className="text-xs text-[#86868B]">
                                        {getGenderMeta(prof.gender).icon}
                                      </span>
                                    )}
                                    {app.applicant.isVerified && (
                                      <ShieldCheck className="h-3.5 w-3.5 text-[#111113]" />
                                    )}
                                  </div>
                                  <div className="text-[11px] text-[#86868B]">
                                    ★ {app.applicant.ratingAvg.toFixed(1)} · ⚡{app.applicant.karmaScore}
                                    {prof ? ` · ${getPlaceMeta(prof.hasPlace).shortLabel}` : ""}
                                  </div>
                                </div>
                              </div>

                              <span className="rounded-full bg-[#f2ede4] px-2.5 py-0.5 text-[10px] font-semibold text-[#52525B]">
                                {app.status === "SELECTED"
                                  ? "Выбран"
                                  : getApplicationStatusLabel(app.status)}
                              </span>
                            </div>

                            {prof && (
                              <div className="flex flex-wrap gap-1 text-[10px]">
                                {prof.heightCm && (
                                  <span className="rounded-full bg-[#f2ede4] px-2 py-0.5 text-[#52525B]">
                                    {prof.heightCm} см
                                  </span>
                                )}
                                {prof.weightKg && (
                                  <span className="rounded-full bg-[#f2ede4] px-2 py-0.5 text-[#52525B]">
                                    {prof.weightKg} кг
                                  </span>
                                )}
                                {prof.bodyType && (
                                  <span className="rounded-full bg-[#f2ede4] px-2 py-0.5 text-[#52525B]">
                                    {getBodyTypeMeta(prof.bodyType)?.shortLabel}
                                  </span>
                                )}
                                {prof.chestSize && (
                                  <span className="rounded-full bg-[#f2ede4] px-2 py-0.5 font-medium text-[#111113]">
                                    Грудь {prof.chestSize}
                                  </span>
                                )}
                                {prof.penisSizeCm && (
                                  <span className="rounded-full bg-[#f2ede4] px-2 py-0.5 font-medium text-[#111113]">
                                    {prof.penisSizeCm} см
                                  </span>
                                )}
                                {(app.sharedPreferences?.length ?? 0) > 0 && (
                                  <span className="rounded-full bg-[#111113] px-2.5 py-0.5 font-medium text-white">
                                    ✨ Совпало:{" "}
                                    {app.sharedPreferences!
                                      .slice(0, 3)
                                      .map((p) => getPreferenceMeta(p).label)
                                      .join(", ")}
                                  </span>
                                )}
                              </div>
                            )}

                            {prof?.stops && prof.stops.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {prof.stops.map((s) => {
                                  const m = getStopMeta(s);
                                  return (
                                    <span
                                      key={s}
                                      className="rounded-full border border-[#E5E5EA] px-2 py-0.5 text-[10px] text-[#52525B]"
                                    >
                                      {m.icon} {m.label}
                                    </span>
                                  );
                                })}
                              </div>
                            )}

                            {app.messages.length > 0 && (
                              <div className="space-y-1.5 rounded-2xl bg-white p-2.5 text-xs">
                                {app.messages.map((m) => (
                                  <div
                                    key={m.id}
                                    className={
                                      m.role === "AUTHOR_QUESTION"
                                        ? "font-medium text-[#111113]"
                                        : "pl-2.5 text-[#52525B] border-l-2 border-[#111113]"
                                    }
                                  >
                                    <span className="text-[10px] text-[#86868B]">
                                      {m.role === "AUTHOR_QUESTION"
                                        ? `Вопрос ${m.questionIndex}/3: `
                                        : "Ответ: "}
                                    </span>
                                    {m.body}
                                  </div>
                                ))}
                              </div>
                            )}

                            {app.status === "PENDING" && listing.status === "ACTIVE" && (
                              <div className="space-y-2 pt-1">
                                {remainingQ > 0 ? (
                                  <div className="flex gap-1.5">
                                    <input
                                      value={drafts[app.id] ?? ""}
                                      onChange={(e) =>
                                        setDrafts((d) => ({ ...d, [app.id]: e.target.value }))
                                      }
                                      placeholder={`Задать вопрос (${remainingQ}/3 осталось)...`}
                                      className="flex-1 rounded-full bg-[#f2ede4] px-3.5 py-2 text-xs text-[#111113] focus:outline-none"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => sendQuestionOrAnswer(app.id)}
                                      aria-label="Отправить вопрос"
                                      className="flex h-8 w-8 items-center justify-center rounded-full bg-[#111113] text-white"
                                    >
                                      <Send className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <div className="text-[11px] text-[#86868B]">
                                    Лимит 3 вопросов исчерпан — примите решение до дедлайна.
                                  </div>
                                )}

                                {errorByApp[app.id] && (
                                  <p className="text-[11px] text-[#E53935]">{errorByApp[app.id]}</p>
                                )}

                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={() => selectApplicant(app.id)}
                                    className="flex flex-1 items-center justify-center gap-1 rounded-full bg-[#111113] py-2 text-xs font-semibold text-white hover:bg-black"
                                  >
                                    <Check className="h-3.5 w-3.5" /> Выбрать на встречу
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => declineOrWithdraw(app.id, "decline")}
                                    aria-label="Отклонить отклик"
                                    className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f2ede4] text-[#71717A] hover:text-[#111113]"
                                  >
                                    <X className="h-4 w-4" />
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )
      ) : myApplications.length === 0 ? (
        <div className="rounded-[26px] border border-dashed border-black/15 bg-white/50 p-6 text-center text-xs text-[#6b665e]">
          Вы ещё не отправляли запросы на встречи.
        </div>
      ) : (
        <div className="space-y-3">
          {myApplications.map((app) => {
            const intention = getIntentionMeta(app.listing.intention);
            const theme = getIntentionTheme(app.listing.intention);
            const answeredIndices = new Set(
              app.messages
                .filter((m) => m.role === "APPLICANT_ANSWER")
                .map((m) => m.questionIndex)
            );
            const hasUnansweredQuestion = app.messages.some(
              (m) => m.role === "AUTHOR_QUESTION" && !answeredIndices.has(m.questionIndex)
            );

            return (
              <div
                key={app.id}
                className="tile-shadow rounded-[26px] border border-black/[0.06] bg-white p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-extrabold text-[#111113]">
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-full text-base"
                      style={{ backgroundColor: theme.bg, color: theme.ink }}
                    >
                      {intention.icon}
                    </span>
                    {app.listing.author.profile?.displayName ?? "Автор"}
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                      app.status === "SELECTED"
                        ? "bg-[#111113] text-white"
                        : "bg-[#f2ede4] text-[#52525B]"
                    }`}
                  >
                    {getApplicationStatusLabel(app.status)}
                  </span>
                </div>

                <p className="line-clamp-2 text-xs text-[#52525B]">{app.listing.body}</p>

                {app.messages.length > 0 && (
                  <div className="space-y-1.5 rounded-2xl bg-[#f7f3ec] p-3 text-xs">
                    {app.messages.map((m) => (
                      <div
                        key={m.id}
                        className={
                          m.role === "AUTHOR_QUESTION"
                            ? "font-medium text-[#111113]"
                            : "pl-2.5 text-[#52525B] border-l-2 border-[#111113]"
                        }
                      >
                        <span className="text-[10px] text-[#86868B]">
                          {m.role === "AUTHOR_QUESTION"
                            ? `Вопрос ${m.questionIndex}/3: `
                            : "Ваш ответ: "}
                        </span>
                        {m.body}
                      </div>
                    ))}
                  </div>
                )}

                {app.status === "PENDING" && hasUnansweredQuestion && (
                  <div className="flex gap-1.5">
                    <input
                      value={drafts[app.id] ?? ""}
                      onChange={(e) => setDrafts((d) => ({ ...d, [app.id]: e.target.value }))}
                      placeholder="Ответить на вопрос автора..."
                      className="flex-1 rounded-full bg-[#f2ede4] px-3.5 py-2 text-xs text-[#111113] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => sendQuestionOrAnswer(app.id)}
                      className="rounded-full bg-[#111113] px-4 py-2 text-xs font-semibold text-white"
                    >
                      Ответить
                    </button>
                  </div>
                )}

                {app.status === "PENDING" && !hasUnansweredQuestion && (
                  <div className="flex items-center justify-between text-[11px] text-[#86868B]">
                    <span className="inline-flex items-center gap-1">
                      <MessageSquare className="h-3 w-3" />
                      Инициатива вопросов у автора
                    </span>
                    <button
                      type="button"
                      onClick={() => declineOrWithdraw(app.id, "withdraw")}
                      className="hover:text-[#E53935]"
                    >
                      Отозвать
                    </button>
                  </div>
                )}

                {errorByApp[app.id] && (
                  <p className="text-[11px] text-[#E53935]">{errorByApp[app.id]}</p>
                )}

                {app.status === "SELECTED" && app.listing.chat && (
                  <Link
                    href={`/chats/${app.listing.chat.id}`}
                    className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[#111113] py-2.5 text-xs font-semibold text-white"
                  >
                    Открыть эфемерный чат <ArrowUpRight className="h-4 w-4" />
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
