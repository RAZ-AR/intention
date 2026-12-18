"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus, Bell } from "lucide-react";
import { useT } from "@/lib/i18n/LocaleProvider";

interface DevUser {
  id: string;
  displayName: string;
  isVerified: boolean;
}

export function TopBar() {
  const pathname = usePathname();
  const tr = useT();
  const [me, setMe] = useState<{ id: string } | null>(null);
  const [devUsers, setDevUsers] = useState<DevUser[]>([]);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => {
        setMe(data.user ?? null);
        setDevUsers(data.devUsers ?? []);
      })
      .catch(() => {});
  }, []);

  async function switchUser(userId: string) {
    await fetch("/api/auth/me", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    window.location.reload();
  }

  // Onboarding renders its own weto-style dark top header
  if (pathname === "/onboarding") return null;

  return (
    <header className="sticky top-0 z-30 bg-[#f4edee]/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-md items-center justify-between px-4 py-3">
        {/* Left soft circular button (like weto menu/action) */}
        <Link
          href="/create"
          title={tr("nav.newListing")}
          className="soft-shadow flex h-10 w-10 items-center justify-center rounded-full border border-black/[0.06] bg-white text-[#111113] transition active:scale-95 hover:bg-[#f9f3f5]"
        >
          <Plus className="h-5 w-5" strokeWidth={2.2} />
        </Link>

        {/* Centered bold lowercase wordmark (like weto) */}
        <Link
          href="/"
          className="serif text-[26px] font-medium italic leading-none tracking-[-0.01em] text-[#17131a]"
        >
          intention
        </Link>

        {/* Right: dev switcher (subtle) + circular notification/requests button */}
        <div className="flex items-center gap-2">
          {devUsers.length > 1 && me && (
            <select
              aria-label={tr("common.switchTestProfile")}
              value={me.id}
              onChange={(e) => switchUser(e.target.value)}
              className="rounded-full border border-[#EBEBEF] bg-[#F6F6F8] px-2 py-1 text-[11px] font-medium text-[#111113] focus:border-[#111113] focus:outline-none"
            >
              {devUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.displayName} {u.isVerified ? "✓" : "⚠"}
                </option>
              ))}
            </select>
          )}

          <Link
            href="/requests"
            title={tr("nav.notifications")}
            className="soft-shadow flex h-10 w-10 items-center justify-center rounded-full border border-black/[0.06] bg-white text-[#111113] transition active:scale-95 hover:bg-[#f9f3f5]"
          >
            <Bell className="h-[18px] w-[18px]" strokeWidth={2.1} />
          </Link>
        </div>
      </div>
    </header>
  );
}
