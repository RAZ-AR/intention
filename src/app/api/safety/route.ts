import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

const safetySchema = z.object({
  action: z.enum(["BLOCK", "REPORT"]),
  targetUserId: z.string(),
  listingId: z.string().optional(),
  reason: z.string().trim().max(100).optional(),
  details: z.string().trim().max(500).optional(),
});

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }

  const parsed = safetySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Некорректные данные" }, { status: 400 });
  }

  const { action, targetUserId, listingId, reason, details } = parsed.data;
  if (targetUserId === user.id) {
    return NextResponse.json({ error: "Нельзя применить к себе" }, { status: 400 });
  }

  if (action === "BLOCK") {
    await prisma.block.upsert({
      where: { blockerId_blockedId: { blockerId: user.id, blockedId: targetUserId } },
      update: {},
      create: { blockerId: user.id, blockedId: targetUserId },
    });
    return NextResponse.json({ ok: true, message: "Пользователь заблокирован и скрыт из ленты" });
  }

  await prisma.report.create({
    data: {
      reporterId: user.id,
      targetId: targetUserId,
      listingId: listingId ?? null,
      reason: reason || "Нарушение правил / стопов",
      details: details || "",
    },
  });

  // Automatically block reported user for safety
  await prisma.block.upsert({
    where: { blockerId_blockedId: { blockerId: user.id, blockedId: targetUserId } },
    update: {},
    create: { blockerId: user.id, blockedId: targetUserId },
  });

  return NextResponse.json({ ok: true, message: "Жалоба отправлена, пользователь скрыт" });
}
