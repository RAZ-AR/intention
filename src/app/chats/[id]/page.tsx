"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Bookmark,
  BookmarkCheck,
  Send,
  Star,
  ShieldBan,
  ChevronLeft,
  Lock,
  ImagePlus,
  Eye,
  EyeOff,
  Sparkles,
  X,
} from "lucide-react";
import { CountdownBadge } from "@/components/CountdownBadge";
import { RATING_CRITERIA, type RatingCriterionKey } from "@/lib/domain/karma";
import { getBodyTypeMeta, getPreferenceMeta } from "@/lib/taxonomy";
import type { BodyType } from "@prisma/client";

interface ChatMessageItem {
  id: string;
  senderId: string;
  kind: "TEXT" | "HIDDEN_PHOTO" | "PHOTO_REQUEST";
  body: string;
  photoId: string | null;
  photoUrl: string | null;
  photoBlurredUrl: string | null;
  viewOnce: boolean;
  viewedAt: string | null;
  isRevoked: boolean;
  requestStatus: string | null;
  createdAt: string;
}

interface ChatDetail {
  id: string;
  status: "EPHEMERAL" | "SAVED";
  expiresAt: string;
  iSaved: boolean;
  peerSaved: boolean;
  hasReviewed: boolean;
  myUserId: string;
  sharedPreferences: string[];
  myHiddenPhotos: { id: string; url: string }[];
  listing: {
    id: string;
    district: string;
    startsAt: string;
  };
  peer: {
    id: string;
    displayName: string;
    age: number | null;
    ratingAvg: number;
    heightCm: number | null;
    weightKg: number | null;
    bodyType: BodyType | null;
    chestSize: string | null;
    penisSizeCm: number | null;
    avatarUrl: string | null;
  };
  messages: ChatMessageItem[];
}

export default function ChatRoomPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [chat, setChat] = useState<ChatDetail | null>(null);
  const [expiredMsg, setExpiredMsg] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");

  const [showPhotoPicker, setShowPhotoPicker] = useState(false);
  const [fulfillRequestId, setFulfillRequestId] = useState<string | null>(null);
  const [viewOnce, setViewOnce] = useState(false);
  const [revealedUrls, setRevealedUrls] = useState<Record<string, string>>({});

  const [showReview, setShowReview] = useState(false);
  const [scores, setScores] = useState<Record<RatingCriterionKey, number>>({
    punctuality: 9,
    accuracy: 9,
    boundaries: 10,
    communication: 9,
    trust: 9,
  });
  const [reviewFeedback, setReviewFeedback] = useState("");

  const load = useCallback(async () => {
    const res = await fetch(`/api/chats/${id}/messages`);
    if (res.status === 410) {
      const d = await res.json();
      setExpiredMsg(d.error || "Чат истёк и удалён");
      return;
    }
    if (res.ok) {
      const d = await res.json();
      setChat(d.chat);
    }
  }, [id]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 2500);
    return () => clearInterval(timer);
  }, [load]);

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    const res = await fetch(`/api/chats/${id}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: text.trim() }),
    });
    setSending(false);
    if (res.ok) {
      setText("");
      load();
    }
  }

  async function requestHiddenPhoto() {
    setNotice("");
    const res = await fetch(`/api/chats/${id}/photos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "REQUEST_HIDDEN_PHOTO" }),
    });
    const d = await res.json();
    if (!res.ok) {
      setNotice(d.error || "Не удалось отправить запрос");
      return;
    }
    load();
  }

  async function sendHiddenPhoto(photoId: string) {
    setNotice("");
    const res = await fetch(`/api/chats/${id}/photos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "SEND_HIDDEN_PHOTO",
        photoId,
        viewOnce,
        fulfillRequestId: fulfillRequestId ?? undefined,
      }),
    });
    if (res.ok) {
      setShowPhotoPicker(false);
      setFulfillRequestId(null);
      setViewOnce(false);
      load();
    }
  }

  async function revokeHiddenPhoto(messageId: string) {
    await fetch(`/api/chats/${id}/photos`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId, action: "REVOKE" }),
    });
    load();
  }

  async function declinePhotoRequest(messageId: string) {
    await fetch(`/api/chats/${id}/photos`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId, action: "DECLINE_REQUEST" }),
    });
    load();
  }

  async function revealHiddenPhoto(msg: ChatMessageItem) {
    const isViewOnceRecipient =
      msg.viewOnce && msg.senderId !== chat?.myUserId && !msg.viewedAt;

    if (isViewOnceRecipient) {
      // The original URL is only issued by MARK_VIEWED and stays valid for a
      // short server-side grace window, never exposed in the message payload.
      const res = await fetch(`/api/chats/${id}/photos`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId: msg.id, action: "MARK_VIEWED" }),
      });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setNotice(data.error || "Не удалось открыть фото");
        load();
        return;
      }
      setRevealedUrls((prev) => ({ ...prev, [msg.id]: data.url! }));
      return;
    }

    if (msg.photoUrl) {
      setRevealedUrls((prev) => ({ ...prev, [msg.id]: msg.photoUrl! }));
    }
  }

  async function handleSaveChat() {
    await fetch(`/api/chats/${id}/save`, { method: "POST" });
    load();
  }

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!chat) return;
    const res = await fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ listingId: chat.listing.id, ...scores }),
    });
    const d = await res.json();
    setReviewFeedback(d.message || d.error || "");
    if (res.ok) {
      setTimeout(() => {
        setShowReview(false);
        load();
      }, 1200);
    }
  }

  async function handleBlock() {
    if (!chat) return;
    await fetch("/api/safety", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "BLOCK",
        targetUserId: chat.peer.id,
        listingId: chat.listing.id,
      }),
    });
    router.push("/chats");
  }

  if (expiredMsg) {
    return (
      <div className="rounded-[24px] bg-[#F7F7F9] p-6 text-center">
        <p className="text-sm font-semibold text-[#111113]">{expiredMsg}</p>
        <button
          type="button"
          onClick={() => router.push("/chats")}
          className="mt-4 rounded-full bg-[#111113] px-5 py-2 text-xs font-semibold text-white"
        >
          К списку чатов
        </button>
      </div>
    );
  }

  if (!chat) {
    return <div className="py-12 text-center text-xs text-[#86868B]">Открываем чат...</div>;
  }

  const peerBody = getBodyTypeMeta(chat.peer.bodyType);
  const peerParams = [
    chat.peer.heightCm ? `${chat.peer.heightCm} см` : null,
    chat.peer.weightKg ? `${chat.peer.weightKg} кг` : null,
    peerBody ? peerBody.shortLabel : null,
    chat.peer.chestSize ? `Грудь ${chat.peer.chestSize}` : null,
    chat.peer.penisSizeCm ? `${chat.peer.penisSizeCm} см` : null,
  ].filter(Boolean);

  return (
    <div className="flex h-[calc(100vh-11rem)] flex-col">
      {/* Clean Weto Header Card */}
      <div className="rounded-[24px] bg-[#F7F7F9] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => router.push("/chats")}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#111113] shadow-sm"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div>
              <div className="text-sm font-bold text-[#111113]">
                {chat.peer.displayName}
                {chat.peer.age ? `, ${chat.peer.age}` : ""}
              </div>
              <div className="text-[11px] text-[#86868B]">
                ★ {chat.peer.ratingAvg.toFixed(1)} · {chat.listing.district}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {!chat.hasReviewed && (
              <button
                type="button"
                onClick={() => setShowReview(true)}
                className="inline-flex items-center gap-1 rounded-full bg-[#111113] px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Star className="h-3 w-3" /> Оценить
              </button>
            )}
            <button
              type="button"
              onClick={handleBlock}
              title="Заблокировать"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#71717A] hover:text-[#E53935]"
            >
              <ShieldBan className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {(peerParams.length > 0 || chat.sharedPreferences.length > 0) && (
          <div className="flex flex-wrap gap-1 text-[10px]">
            {peerParams.map((p) => (
              <span key={p} className="rounded-full bg-white px-2.5 py-0.5 text-[#52525B]">
                {p}
              </span>
            ))}
            {chat.sharedPreferences.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#111113] px-2.5 py-0.5 font-medium text-white">
                <Sparkles className="h-2.5 w-2.5" />
                {chat.sharedPreferences.map((id) => getPreferenceMeta(id).label).join(", ")}
              </span>
            )}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 border-t border-[#E8E8EC] pt-2">
          {chat.status === "SAVED" ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111113]">
              <BookmarkCheck className="h-3.5 w-3.5" /> Чат сохранён обоюдно
            </span>
          ) : (
            <>
              <CountdownBadge targetIso={chat.expiresAt} prefix="Осталось" />
              <button
                type="button"
                onClick={handleSaveChat}
                disabled={chat.iSaved}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                  chat.iSaved
                    ? "bg-white text-[#86868B]"
                    : "bg-[#111113] text-white"
                }`}
              >
                <Bookmark className="h-3 w-3" />
                {chat.iSaved
                  ? "Ждём согласия"
                  : chat.peerSaved
                  ? "Принять сохранение"
                  : "Сохранить"}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="my-3 flex-1 space-y-2.5 overflow-y-auto px-1">
        {chat.messages.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#86868B]">
            Чат эфемерный — договоритесь о встрече или обменяйтесь скрытыми фото.
          </div>
        ) : (
          chat.messages.map((m) => {
            const mine = m.senderId === chat.myUserId;

            if (m.kind === "PHOTO_REQUEST") {
              return (
                <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div className="max-w-[85%] rounded-[20px] border border-[#E5E5EA] bg-[#F7F7F9] p-3.5 text-xs text-[#111113] space-y-2">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <Lock className="h-3.5 w-3.5" />
                      {mine ? "Вы запросили скрытое фото" : `${chat.peer.displayName} запрашивает скрытое фото`}
                    </div>
                    {m.requestStatus === "FULFILLED" ? (
                      <div className="text-[11px] text-[#52525B]">✓ Фото отправлено</div>
                    ) : m.requestStatus === "DECLINED" ? (
                      <div className="text-[11px] text-[#86868B]">Запрос отклонён</div>
                    ) : !mine ? (
                      <div className="flex gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setFulfillRequestId(m.id);
                            setShowPhotoPicker(true);
                          }}
                          className="rounded-full bg-[#111113] px-3 py-1.5 text-[11px] font-semibold text-white"
                        >
                          Отправить из альбома
                        </button>
                        <button
                          type="button"
                          onClick={() => declinePhotoRequest(m.id)}
                          className="rounded-full bg-white px-3 py-1.5 text-[11px] text-[#71717A]"
                        >
                          Отклонить
                        </button>
                      </div>
                    ) : (
                      <div className="text-[11px] text-[#86868B]">Ожидает ответа...</div>
                    )}
                  </div>
                </div>
              );
            }

            if (m.kind === "HIDDEN_PHOTO") {
              const openedUrl = revealedUrls[m.id];
              const expiredViewOnce =
                m.viewOnce && !mine && Boolean(m.viewedAt) && !openedUrl;
              const isRevealed = mine || Boolean(openedUrl);

              return (
                <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div className="w-56 overflow-hidden rounded-[20px] border border-[#E5E5EA] bg-[#F7F7F9] p-2 space-y-2">
                    {m.isRevoked ? (
                      <div className="flex items-center justify-center gap-1.5 py-6 text-[11px] text-[#86868B]">
                        <EyeOff className="h-4 w-4" /> Доступ отозван
                      </div>
                    ) : expiredViewOnce ? (
                      <div className="flex items-center justify-center gap-1.5 py-6 text-[11px] text-[#86868B]">
                        <EyeOff className="h-4 w-4" /> Одноразовое фото просмотрено
                      </div>
                    ) : (
                      <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-[#EAEAEF]">
                        <img
                          src={isRevealed ? openedUrl ?? m.photoUrl ?? "" : m.photoBlurredUrl ?? ""}
                          alt="Скрытое фото"
                          className={`h-full w-full object-cover ${
                            isRevealed ? "" : "scale-105 blur-md"
                          }`}
                        />
                        {!isRevealed && (
                          <button
                            type="button"
                            onClick={() => revealHiddenPhoto(m)}
                            className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/35 text-white"
                          >
                            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#111113]">
                              <Eye className="h-5 w-5" />
                            </span>
                            <span className="rounded-full bg-[#111113]/85 px-3 py-1 text-[11px] font-semibold">
                              {m.viewOnce ? "Открыть 1 раз" : "Открыть скрытое фото"}
                            </span>
                          </button>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between px-1 text-[10px] text-[#71717A]">
                      <span>{m.viewOnce ? "🔒 1 просмотр" : "🔒 Скрытое фото"}</span>
                      {mine && !m.isRevoked && (
                        <button
                          type="button"
                          onClick={() => revokeHiddenPhoto(m.id)}
                          className="font-semibold text-[#E53935] hover:underline"
                        >
                          Отозвать
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[82%] rounded-[20px] px-4 py-2.5 text-sm ${
                    mine
                      ? "bg-[#111113] text-white rounded-br-sm"
                      : "bg-[#F4F4F6] text-[#111113] rounded-bl-sm"
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words">{m.body}</p>
                </div>
              </div>
            );
          })
        )}
      </div>

      {notice && (
        <p className="mb-2 text-center text-[11px] text-[#E53935]">{notice}</p>
      )}

      {/* Clean Pill Composer */}
      <form onSubmit={sendMessage} className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            setFulfillRequestId(null);
            setShowPhotoPicker(true);
          }}
          title="Отправить фото из скрытого альбома"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F5F5F7] text-[#111113] hover:bg-[#EAEAEF]"
        >
          <Lock className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={requestHiddenPhoto}
          title="Запросить скрытое фото"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F5F5F7] text-[#52525B] hover:bg-[#EAEAEF]"
        >
          <ImagePlus className="h-4 w-4" />
        </button>

        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Сообщение..."
          className="min-w-0 flex-1 rounded-full bg-[#F5F5F7] px-4 py-2.5 text-sm text-[#111113] placeholder:text-[#A1A1AA] focus:bg-[#EFEFF2] focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending || !text.trim()}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#111113] text-white transition active:scale-95 disabled:opacity-40"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>

      {/* Hidden Photo Album Picker */}
      {showPhotoPicker && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="soft-shadow w-full max-w-md space-y-4 rounded-[28px] bg-white p-5 text-[#111113]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold">
                <Lock className="h-4 w-4" /> Скрытый альбом
              </div>
              <button
                type="button"
                onClick={() => setShowPhotoPicker(false)}
                className="rounded-full bg-[#F5F5F7] p-1.5 text-[#52525B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <label className="flex items-center justify-between rounded-2xl bg-[#F5F5F7] px-3.5 py-2.5 text-xs">
              <span>Одноразовый просмотр (исчезнет после открытия)</span>
              <input
                type="checkbox"
                checked={viewOnce}
                onChange={(e) => setViewOnce(e.target.checked)}
                className="h-4 w-4 accent-[#111113]"
              />
            </label>

            {chat.myHiddenPhotos.length === 0 ? (
              <div className="rounded-2xl bg-[#F7F7F9] p-6 text-center text-xs text-[#86868B]">
                Скрытый альбом пока пуст.{" "}
                <Link href="/profile" className="font-semibold text-[#111113] underline">
                  Добавить скрытые фото
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {chat.myHiddenPhotos.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => sendHiddenPhoto(p.id)}
                    className="aspect-square overflow-hidden rounded-2xl border-2 border-transparent hover:border-[#111113]"
                  >
                    <img src={p.url} alt="Скрытое" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Clean White Review Modal with weto monochrome sliders */}
      {showReview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSubmitReview}
            className="soft-shadow w-full max-w-sm space-y-4 rounded-[28px] bg-white p-6 text-[#111113]"
          >
            <div>
              <h2 className="display-title text-xl font-bold">
                Оценить встречу с {chat.peer.displayName}
              </h2>
              <p className="mt-1 text-[11px] text-[#86868B]">
                Оценка слепая: откроется после того, как оба проголосуют (или через 48ч).
              </p>
            </div>

            {RATING_CRITERIA.map((c) => (
              <div key={c.key} className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span>{c.label}</span>
                  <span>{scores[c.key]} / 10</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={scores[c.key]}
                  onChange={(e) =>
                    setScores((s) => ({ ...s, [c.key]: Number(e.target.value) }))
                  }
                  className="weto-range w-full"
                />
              </div>
            ))}

            {reviewFeedback && (
              <p className="text-center text-xs font-medium text-[#111113]">
                {reviewFeedback}
              </p>
            )}

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowReview(false)}
                className="flex-1 rounded-full bg-[#F5F5F7] py-2.5 text-xs font-semibold text-[#52525B]"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="flex-1 rounded-full bg-[#111113] py-2.5 text-xs font-semibold text-white"
              >
                Отправить
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
