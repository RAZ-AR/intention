import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { listingVars, notifyUser } from "@/lib/telegram-notify";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  if (!user.isVerified) {
    return NextResponse.json(
      { error: "Для отклика на встречу пройдите верификацию профиля" },
      { status: 403 }
    );
  }

  const { id: listingId } = await context.params;
  const listing = await prisma.listing.findUnique({ where: { id: listingId } });
  if (!listing || listing.status !== "ACTIVE") {
    return NextResponse.json({ error: "Объявление уже не активно" }, { status: 404 });
  }
  if (listing.authorId === user.id) {
    return NextResponse.json(
      { error: "Нельзя откликнуться на собственное объявление" },
      { status: 400 }
    );
  }
  if (new Date() >= listing.selectionDeadlineAt) {
    return NextResponse.json(
      { error: "Время приёма откликов на это объявление истекло" },
      { status: 400 }
    );
  }

  // Check mutual blocks
  const block = await prisma.block.findFirst({
    where: {
      OR: [
        { blockerId: user.id, blockedId: listing.authorId },
        { blockerId: listing.authorId, blockedId: user.id },
      ],
    },
  });
  if (block) {
    return NextResponse.json({ error: "Отклик недоступен" }, { status: 403 });
  }

  let note = "";
  try {
    const body = (await request.json()) as { note?: string };
    note = (body.note ?? "").trim().slice(0, 150);
  } catch {
    // Empty body is fine
  }

  const existing = await prisma.application.findUnique({
    where: { listingId_applicantId: { listingId, applicantId: user.id } },
  });
  if (existing) {
    return NextResponse.json({ error: "Вы уже отправили запрос на эту встречу" }, { status: 409 });
  }

  const application = await prisma.application.create({
    data: {
      listingId,
      applicantId: user.id,
      note,
      status: "PENDING",
    },
  });

  await notifyUser({
    userId: listing.authorId,
    kind: "new_application",
    path: "/requests",
    vars: {
      ...listingVars(listing),
      senderName: user.profile?.displayName,
      preview: note || undefined,
    },
  });

  return NextResponse.json({ application }, { status: 201 });
}
