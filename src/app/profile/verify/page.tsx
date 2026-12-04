"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Camera, Lock } from "lucide-react";

interface VerificationSession {
  id: string;
  gesturePrompt: string;
  nonce: string;
}

export default function VerifyPage() {
  const router = useRouter();
  const [session, setSession] = useState<VerificationSession | null>(null);
  const [isVerified, setIsVerified] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/verification")
      .then((r) => r.json())
      .then(async (data) => {
        if (data.isVerified) {
          setIsVerified(true);
        } else if (data.activeSession) {
          setSession(data.activeSession);
        } else {
          const created = await fetch("/api/verification", { method: "POST" }).then((r) =>
            r.json()
          );
          setSession(created.session);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSelfie(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !session) return;
    setSubmitting(true);
    setMessage("");
    const fd = new FormData();
    fd.append("sessionId", session.id);
    fd.append("file", file);

    const res = await fetch("/api/verification", { method: "PUT", body: fd });
    const json = await res.json();
    setSubmitting(false);

    if (res.ok) {
      setIsVerified(true);
      setMessage(json.message);
      setTimeout(() => router.push("/profile"), 1400);
    } else {
      setMessage(json.error || "Ошибка проверки");
    }
  }

  if (loading) {
    return <div className="py-12 text-center text-xs text-[#86868B]">Готовим жест...</div>;
  }

  if (isVerified) {
    return (
      <div className="rounded-[28px] bg-[#F7F7F9] p-6 text-center">
        <ShieldCheck className="mx-auto h-10 w-10 text-[#111113]" />
        <h1 className="display-title mt-3 text-xl font-bold text-[#111113]">
          Профиль верифицирован
        </h1>
        <p className="mt-1 text-xs text-[#86868B]">
          {message || "Теперь вы можете создавать карточки и отправлять отклики (+10 к карме)."}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-[28px] bg-[#F7F7F9] p-5 text-[#111113] space-y-4">
      <div className="text-center">
        <h1 className="display-title text-[22px] font-bold">Верификация жестом</h1>
        <p className="mt-1 text-xs text-[#86868B]">
          Сделайте селфи с жестом ниже — фото удаляется сразу после проверки.
        </p>
      </div>

      {session && (
        <div className="rounded-[22px] bg-[#111113] p-4 text-center text-white">
          <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
            Код #{session.nonce}
          </div>
          <div className="display-title mt-1 text-base font-bold">
            {session.gesturePrompt}
          </div>
        </div>
      )}

      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-full bg-[#111113] py-3.5 text-sm font-semibold text-white transition active:scale-95">
        <Camera className="h-4 w-4" />
        {submitting ? "Проверяем и удаляем фото..." : "Сделать селфи"}
        <input
          type="file"
          accept="image/*"
          capture="user"
          className="hidden"
          onChange={handleSelfie}
          disabled={submitting}
        />
      </label>

      {message && <p className="text-center text-xs text-[#E53935]">{message}</p>}

      <div className="flex items-start gap-2 rounded-2xl bg-white p-3.5 text-[11px] text-[#52525B]">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#111113]" />
        <span>
          <strong>Нулевое хранение:</strong> исходное селфи удаляется с сервера сразу после
          проверки. В профиле остаётся только бейдж.
        </span>
      </div>
    </div>
  );
}
