import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyTelegramInitData } from "@/lib/telegram";
import { prisma } from "@/lib/prisma";
import { setSessionCookie } from "@/lib/auth";
import { normalizeLocale, LOCALE_COOKIE } from "@/lib/i18n/config";
import { notifyUser } from "@/lib/telegram-notify";

export async function POST(request: Request) {
  const body = (await request.json()) as { initData?: string };
  const botToken = process.env.TELEGRAM_BOT_TOKEN || "";

  if (!body.initData) {
    return NextResponse.json({ error: "initData обязателен" }, { status: 400 });
  }

  const verification = verifyTelegramInitData(body.initData, botToken);
  if (!verification.valid) {
    return NextResponse.json({ error: verification.error }, { status: 401 });
  }

  // Язык весточек: сначала ручной выбор человека (кука), иначе язык Telegram.
  const savedLocale = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale =
    normalizeLocale(savedLocale) ?? normalizeLocale(verification.user.language_code) ?? "ru";

  const tgId = String(verification.user.id);
  const username = verification.user.username ? verification.user.username.slice(0, 64) : null;
  let user = await prisma.user.findUnique({ where: { telegramId: tgId } });
  const isNewUser = !user;

  if (!user) {
    user = await prisma.user.create({
      data: {
        telegramId: tgId,
        telegramUsername: username,
        notificationsEnabled: true,
        profile: {
          create: {
            displayName: verification.user.first_name || "Участник",
            age: 24,
            gender: "OTHER",
            lookingForGenders: ["WOMAN", "MAN", "NON_BINARY"],
            intentions: ["COFFEE", "WALK"],
            hasPlace: "NEUTRAL",
            stops: ["no_photos"],
            locale,
            city: "Ереван",
            district: "Кентрон",
          },
        },
      },
    });
  } else {
    await prisma.user.update({
      where: { id: user.id },
      data: { telegramUsername: username },
    });
    await prisma.userProfile
      .update({ where: { userId: user.id }, data: { locale } })
      .catch(() => {});
  }

  await setSessionCookie(user.id);

  if (isNewUser) {
    await notifyUser({ userId: user.id, kind: "welcome", path: "/" });
  }

  return NextResponse.json({ ok: true, userId: user.id });
}
