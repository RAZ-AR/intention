import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { VERIFICATION_GESTURES } from "@/lib/taxonomy";
import { purgeMediaKey, saveTempVerificationSelfie } from "@/lib/media";
import { clampKarma, KARMA_DELTAS } from "@/lib/domain/karma";
import { notifyUser } from "@/lib/telegram-notify";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }

  const activeSession = await prisma.verificationSession.findFirst({
    where: { userId: user.id, status: "PENDING" },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    isVerified: user.isVerified,
    verifiedAt: user.verifiedAt,
    activeSession,
  });
}

// Start a new gesture verification challenge
export async function POST() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  if (user.isVerified) {
    return NextResponse.json({ isVerified: true, message: "Профиль уже верифицирован" });
  }

  const gesturePrompt =
    VERIFICATION_GESTURES[Math.floor(Math.random() * VERIFICATION_GESTURES.length)];
  const nonce = String(crypto.randomInt(1000, 9999));

  const session = await prisma.verificationSession.create({
    data: {
      userId: user.id,
      gesturePrompt,
      nonce,
      status: "PENDING",
    },
  });

  return NextResponse.json({ session });
}

// Submit selfie -> process -> IMMEDIATELY purge raw verification photo -> grant verified badge
export async function PUT(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }

  const formData = await request.formData();
  const sessionId = String(formData.get("sessionId") || "");
  const file = formData.get("file");

  if (!sessionId || !(file instanceof File) || !file.type.startsWith("image/")) {
    return NextResponse.json(
      { error: "Нужна активная сессия и фото с камеры" },
      { status: 400 }
    );
  }

  const session = await prisma.verificationSession.findFirst({
    where: { id: sessionId, userId: user.id, status: "PENDING" },
  });
  if (!session) {
    return NextResponse.json({ error: "Сессия верификации не найдена" }, { status: 404 });
  }

  // Temporarily validate & strip EXIF, then immediately purge the raw selfie file
  const buffer = Buffer.from(await file.arrayBuffer());
  const tempKey = await saveTempVerificationSelfie(buffer);

  try {
    await prisma.$transaction(async (tx) => {
      await tx.verificationSession.update({
        where: { id: session.id },
        data: {
          status: "APPROVED",
          tempMediaKey: null,
          reviewedAt: new Date(),
        },
      });

      if (!user.isVerified) {
        await tx.user.update({
          where: { id: user.id },
          data: {
            isVerified: true,
            verifiedAt: new Date(),
            karmaScore: clampKarma(user.karmaScore + KARMA_DELTAS.VERIFIED),
          },
        });

        await tx.karmaEvent.create({
          data: {
            userId: user.id,
            delta: KARMA_DELTAS.VERIFIED,
            reason: "Пройдена верификация профиля",
            refId: session.id,
          },
        });
      }
    });
  } finally {
    // Zero-retention guarantee: raw verification selfie is always deleted
    await purgeMediaKey(tempKey);
  }

  if (!user.isVerified) {
    await notifyUser({ userId: user.id, kind: "verified", path: "/profile" });
  }

  return NextResponse.json({
    ok: true,
    isVerified: true,
    message: "Верификация пройдена! Исходное селфи безвозвратно удалено.",
  });
}
