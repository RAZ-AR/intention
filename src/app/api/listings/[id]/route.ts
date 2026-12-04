import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { clampKarma, KARMA_DELTAS } from "@/lib/domain/karma";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }

  const { id } = await context.params;
  const listing = await prisma.listing.findUnique({ where: { id } });
  if (!listing || listing.authorId !== user.id) {
    return NextResponse.json({ error: "Объявление не найдено" }, { status: 404 });
  }

  if (listing.status === "ACTIVE") {
    await prisma.listing.update({
      where: { id: listing.id },
      data: { status: "CANCELLED" },
    });
    return NextResponse.json({ ok: true, status: "CANCELLED" });
  }

  if (listing.status === "MATCHED") {
    await prisma.$transaction(async (tx) => {
      await tx.listing.update({
        where: { id: listing.id },
        data: { status: "CANCELLED_AFTER_MATCH" },
      });
      await tx.user.update({
        where: { id: user.id },
        data: { karmaScore: clampKarma(user.karmaScore + KARMA_DELTAS.CANCELLED_AFTER_MATCH) },
      });
      await tx.karmaEvent.create({
        data: {
          userId: user.id,
          delta: KARMA_DELTAS.CANCELLED_AFTER_MATCH,
          reason: "Отмена встречи после выбора кандидата",
          refId: listing.id,
        },
      });
    });
    return NextResponse.json({ ok: true, status: "CANCELLED_AFTER_MATCH" });
  }

  return NextResponse.json({ error: "Объявление уже закрыто" }, { status: 400 });
}
