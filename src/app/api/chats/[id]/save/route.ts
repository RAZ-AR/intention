import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { computeSaveChatTransition } from "@/lib/domain/chat-lifecycle";
import { hasBlockBetween } from "@/lib/blocking";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }

  const { id } = await context.params;
  const chat = await prisma.chat.findUnique({ where: { id } });
  if (!chat || (chat.authorId !== user.id && chat.applicantId !== user.id)) {
    return NextResponse.json({ error: "Чат не найден" }, { status: 404 });
  }
  if (await hasBlockBetween(chat.authorId, chat.applicantId)) {
    return NextResponse.json({ error: "Чат недоступен" }, { status: 403 });
  }

  const transition = computeSaveChatTransition({
    status: chat.status,
    expiresAt: chat.expiresAt,
    isAuthor: chat.authorId === user.id,
    authorSavedAt: chat.authorSavedAt,
    applicantSavedAt: chat.applicantSavedAt,
  });

  if (!transition.ok) {
    return NextResponse.json({ error: transition.error }, { status: 400 });
  }

  const updated = await prisma.chat.update({
    where: { id: chat.id },
    data: {
      status: transition.nextStatus,
      authorSavedAt: transition.authorSavedAt,
      applicantSavedAt: transition.applicantSavedAt,
    },
  });

  return NextResponse.json({
    ok: true,
    status: updated.status,
    mutuallySaved: updated.status === "SAVED",
  });
}
