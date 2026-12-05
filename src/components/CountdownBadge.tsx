"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

function formatRemaining(ms: number): string {
  if (ms <= 0) return "Истекло";
  const totalMin = Math.floor(ms / 60000);
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    return `${days}д ${hours % 24}ч`;
  }
  if (hours > 0) return `${hours}ч ${mins}м`;
  return `${Math.max(1, mins)} мин`;
}

export function CountdownBadge({
  targetIso,
  prefix = "Выбор через",
  onColor = false,
}: {
  targetIso: string;
  prefix?: string;
  onColor?: boolean;
}) {
  const [remainingMs, setRemainingMs] = useState(() => new Date(targetIso).getTime() - Date.now());

  useEffect(() => {
    const id = setInterval(() => {
      setRemainingMs(new Date(targetIso).getTime() - Date.now());
    }, 15000);
    return () => clearInterval(id);
  }, [targetIso]);

  const urgent = remainingMs > 0 && remainingMs <= 30 * 60 * 1000;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] ${
        urgent
          ? "bg-[#FFF1F0] font-semibold text-[#E53935]"
          : onColor
          ? "bg-white/75 font-bold text-[#111113] backdrop-blur"
          : "bg-[#F4F4F6] font-medium text-[#52525B]"
      }`}
    >
      <Clock className="h-3 w-3" strokeWidth={2.1} />
      {remainingMs <= 0 ? "Истекло" : `${prefix} ${formatRemaining(remainingMs)}`}
    </span>
  );
}
