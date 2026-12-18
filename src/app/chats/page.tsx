"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookmarkCheck, ShieldCheck } from "lucide-react";
import { CountdownBadge } from "@/components/CountdownBadge";
import { getIntentionMeta } from "@/lib/taxonomy";
import { getAura } from "@/lib/intention-theme";
import { useLocale } from "@/lib/i18n/LocaleProvider";
import type { IntentionType } from "@prisma/client";

interface ChatSummary {
  id: string;
  status: "EPHEMERAL" | "SAVED";
  expiresAt: string;
  iSaved: boolean;
  peerSaved: boolean;
  listing: {
    id: string;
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
  const { locale, t } = useLocale();
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/chats")
      .then((r) => r.json())
      .then((d) => setChats(d.chats ?? []))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-3">
        <div className="h-8 w-28 animate-pulse rounded-full bg-white/60" />
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-[76px] animate-pulse rounded-[24px] bg-white/60" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="display-title text-[28px] font-extrabold text-[#111113]">
          {t("chats.title")}
        </h1>
        <p className="mt-1 text-xs text-[#665c68]">{t("chats.subtitle")}</p>
      </div>

      {chats.length === 0 ? (
        <div className="rounded-[26px] border border-dashed border-black/15 bg-white/50 p-8 text-center text-xs text-[#665c68]">
          {t("chats.empty")}
        </div>
      ) : (
        <div className="space-y-2">
          {chats.map((chat) => {
            const intention = getIntentionMeta(chat.listing.intention, locale);
            const theme = getAura(chat.listing.id, chat.listing.intention);
            const isSaved = chat.status === "SAVED";
            return (
              <Link
                key={chat.id}
                href={`/chats/${chat.id}`}
                className="tile-shadow flex items-center justify-between gap-3 rounded-[24px] border border-black/[0.06] bg-white p-3 transition active:scale-[0.99] hover:bg-[#fdf9fa]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {chat.peer.avatarUrl ? (
                    <img
                      src={chat.peer.avatarUrl}
                      alt={chat.peer.displayName}
                      className="h-12 w-12 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#f3eaed] text-sm font-bold text-[#111113]">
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
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px]"
                        style={{ background: `${theme.orb}, ${theme.background}` }}
                      >
                        {intention.icon}
                      </span>
                    </div>
                    <p className="truncate text-xs text-[#86868B]">
                      {chat.lastMessage?.body || t("chats.openHint")}
                    </p>
                  </div>
                </div>

                <div className="shrink-0">
                  {isSaved ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#111113] px-2.5 py-1 text-[10px] font-semibold text-white">
                      <BookmarkCheck className="h-3 w-3" /> {t("chats.saved")}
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
