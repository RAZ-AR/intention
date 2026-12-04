import { NextResponse } from "next/server";
import { verifyTelegramInitData } from "@/lib/telegram";
import { prisma } from "@/lib/prisma";
import { setSessionCookie } from "@/lib/auth";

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

  const tgId = String(verification.user.id);
  let user = await prisma.user.findUnique({ where: { telegramId: tgId } });
  if (!user) {
    user = await prisma.user.create({
      data: {
        telegramId: tgId,
        profile: {
          create: {
            displayName: verification.user.first_name || "Участник",
            age: 24,
            gender: "OTHER",
            lookingForGenders: ["WOMAN", "MAN", "NON_BINARY"],
            intentions: ["COFFEE", "WALK"],
            hasPlace: "NEUTRAL",
            stops: ["no_photos"],
            city: "Москва",
            district: "Центр",
          },
        },
      },
    });
  }

  await setSessionCookie(user.id);
  return NextResponse.json({ ok: true, userId: user.id });
}
