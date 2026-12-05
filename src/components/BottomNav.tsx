"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flame, Inbox, MessageCircle, Plus } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Лента", icon: Flame },
  { href: "/requests", label: "Отклики", icon: Inbox },
  { href: "/create", label: "Создать", icon: Plus },
  { href: "/chats", label: "Чаты", icon: MessageCircle },
];

export function BottomNav() {
  const pathname = usePathname();
  const [avatar, setAvatar] = useState<{ url: string | null; initial: string }>({
    url: null,
    initial: "I",
  });

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (!d.user) return;
        setAvatar({
          url: d.user.photos?.[0]?.url ?? null,
          initial: (d.user.profile?.displayName ?? "I").slice(0, 1).toUpperCase(),
        });
      })
      .catch(() => {});
  }, []);

  if (pathname === "/onboarding") return null;

  const isProfile = pathname.startsWith("/profile");

  return (
    <div className="pointer-events-none fixed bottom-0 left-0 right-0 z-40 flex justify-center px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
      {/* Weto frosted glass floating pill dock with crisp white circular buttons + avatar on right */}
      <nav
        aria-label="Основная навигация"
        className="dock-shadow pointer-events-auto flex items-center gap-2 rounded-full border border-black/[0.06] bg-white/90 p-1.5 backdrop-blur-xl"
      >
        {NAV_ITEMS.map((item) => {
          const isActive =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              title={item.label}
              className={`flex h-11 w-11 items-center justify-center rounded-full transition-all active:scale-95 ${
                isActive
                  ? "bg-[#111113] text-white shadow-sm"
                  : "bg-[#f2ede4] text-[#52525B] hover:bg-[#e9e1d4] hover:text-[#111113]"
              }`}
            >
              <Icon className="h-[19px] w-[19px]" strokeWidth={isActive ? 2.3 : 1.9} />
            </Link>
          );
        })}

        {/* Far-right circular user avatar button (weto signature) */}
        <Link
          href="/profile"
          aria-label="Профиль"
          title="Профиль"
          className={`flex h-11 w-11 items-center justify-center overflow-hidden rounded-full border-2 transition-all active:scale-95 ${
            isProfile
              ? "border-[#111113] bg-[#111113] text-white"
              : "border-white bg-[#E8E8EC] text-[#111113] shadow-sm"
          }`}
        >
          {avatar.url ? (
            <img src={avatar.url} alt="Профиль" className="h-full w-full object-cover" />
          ) : (
            <span className="text-xs font-bold">{avatar.initial}</span>
          )}
        </Link>
      </nav>
    </div>
  );
}
