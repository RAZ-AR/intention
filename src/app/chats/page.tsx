"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookmarkCheck, ShieldCheck } from "lucide-react";
import { CountdownBadge } from "@/components/CountdownBadge";
import { getIntentionMeta } from "@/lib/taxonomy";
import type { IntentionType } from "@prisma/client";

interface ChatSummary {
  id: string;
  status: "EPHEMERAL" | "SAVED";
  expiresAt: string;
  iSaved: boolean;
  peerSaved: boolean;
  listing: {
    intention: IntentionType;
    startsAt: string;
    district: string;
  };
  peer: {
    displayName: string;
    age: number | null;
    isVerified: boolean;
    ratingAvg: number;
    avatarUrl: string | null;
  };
  lastMessage: { body: string; createdAt: string } | null;
}

export default function ChatsListPage() {
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/chats")
      .then((r) => r.json())
      .then((d) => setChats(d.chats ?? []))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="py-12 text-center text-xs text-[#86868B]">Загрузка чатов...</div>;
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="display-title text-[22px] font-bold text-[#111113]">Чаты</h1>
        <p className="mt-0.5 text-xs text-[#86868B]">
          Исчезают через 12 часов после начала встречи, если оба не сохранили.
        </p>
      </div>

      {chats.length === 0 ? (
        <div className="rounded-[24px] bg-[#F7F7F9] p-8 text-center text-xs text-[#86868B]">
          Активных чатов пока нет. Чат откроется сразу после выбора на встречу.
        </div>
      ) : (
        <div className="divide-y divide-[#F1F1F4]">
          {chats.map((chat) => {
            const intention = getIntentionMeta(chat.listing.intention);
            const isSaved = chat.status === "SAVED";
            return (
              <Link
                key={chat.id}
                href={`/chats/${chat.id}`}
                className="flex items-center justify-between gap-3 py-3.5 transition hover:opacity-80"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {chat.peer.avatarUrl ? (
                    <img
                      src={chat.peer.avatarUrl}
                      alt={chat.peer.displayName}
                      className="h-12 w-12 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#EFEFF2] text-sm font-bold text-[#111113]">
                      {chat.peer.displayName.slice(0, 1)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-[#111113]">
                      <span className="truncate">
                        {chat.peer.displayName}
                        {chat.peer.age ? `, ${chat.peer.age}` : ""}
                      </span>
                      {chat.peer.isVerified && (
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#111113]" />
                      )}
                      <span className="text-xs">{intention.icon}</span>
                    </div>
                    <p className="truncate text-xs text-[#86868B]">
                      {chat.lastMessage?.body || "Чат открыт — договоритесь о деталях"}
                    </p>
                  </div>
                </div>

                <div className="shrink-0">
                  {isSaved ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#111113] px-2.5 py-1 text-[10px] font-semibold text-white">
                      <BookmarkCheck className="h-3 w-3" /> Сохранён
                    </span>
                  ) : (
                    <CountdownBadge targetIso={chat.expiresAt} prefix="" />
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
