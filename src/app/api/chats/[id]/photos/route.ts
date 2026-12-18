import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { isChatExpired } from "@/lib/domain/chat-lifecycle";
import { hasBlockBetween } from "@/lib/blocking";
import { notifyUser } from "@/lib/telegram-notify";

function peerId(chat: { authorId: string; applicantId: string }, userId: string): string {
  return chat.authorId === userId ? chat.applicantId : chat.authorId;
}

const postSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("SEND_HIDDEN_PHOTO"),
    photoId: z.string(),
    viewOnce: z.boolean().optional().default(false),
    fulfillRequestId: z.string().optional(),
  }),
  z.object({
    action: z.literal("REQUEST_HIDDEN_PHOTO"),
  }),
]);

const patchSchema = z.object({
  messageId: z.string(),
  action: z.enum(["REVOKE", "DECLINE_REQUEST", "MARK_VIEWED"]),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }

  const { id: chatId } = await context.params;
  const chat = await prisma.chat.findUnique({ where: { id: chatId } });
  if (!chat || (chat.authorId !== user.id && chat.applicantId !== user.id)) {
    return NextResponse.json({ error: "Чат не найден" }, { status: 404 });
  }
  if (await hasBlockBetween(chat.authorId, chat.applicantId)) {
    return NextResponse.json({ error: "Чат недоступен" }, { status: 403 });
  }
  if (isChatExpired(chat.status, chat.expiresAt)) {
    return NextResponse.json({ error: "Чат уже истёк" }, { status: 410 });
  }

  const parsed = postSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }

  const data = parsed.data;

  if (data.action === "REQUEST_HIDDEN_PHOTO") {
    // Anti-nagging: max 1 pending photo request per sender in this chat
    const existingPending = await prisma.chatMessage.findFirst({
      where: {
        chatId,
        senderId: user.id,
        kind: "PHOTO_REQUEST",
        requestStatus: "PENDING",
      },
    });
    if (existingPending) {
      return NextResponse.json(
        { error: "Вы уже отправили запрос на скрытое фото" },
        { status: 409 }
      );
    }

    const msg = await prisma.chatMessage.create({
      data: {
        chatId,
        senderId: user.id,
        kind: "PHOTO_REQUEST",
        body: "Запрос на скрытое фото из приватного альбома",
        requestStatus: "PENDING",
      },
    });

    await notifyUser({
      userId: peerId(chat, user.id),
      kind: "photo_request",
      path: `/chats/${chatId}`,
      vars: { senderName: user.profile?.displayName },
    });

    return NextResponse.json({ message: msg }, { status: 201 });
  }

  // SEND_HIDDEN_PHOTO
  const photo = await prisma.userPhoto.findFirst({
    where: { id: data.photoId, userId: user.id, isHidden: true },
  });
  if (!photo) {
    return NextResponse.json(
      { error: "Фото не найдено в вашем скрытом альбоме" },
      { status: 404 }
    );
  }

  const msg = await prisma.$transaction(async (tx) => {
    if (data.fulfillRequestId) {
      await tx.chatMessage.updateMany({
        where: {
          id: data.fulfillRequestId,
          chatId,
          kind: "PHOTO_REQUEST",
          requestStatus: "PENDING",
        },
        data: { requestStatus: "FULFILLED" },
      });
    }

    return tx.chatMessage.create({
      data: {
        chatId,
        senderId: user.id,
        kind: "HIDDEN_PHOTO",
        body: data.viewOnce ? "Скрытое фото (одноразовый просмотр)" : "Скрытое фото",
        photoId: photo.id,
        viewOnce: data.viewOnce,
      },
    });
  });

  await notifyUser({
    userId: peerId(chat, user.id),
    kind: "photo_sent",
    path: `/chats/${chatId}`,
    vars: { senderName: user.profile?.displayName },
  });

  return NextResponse.json({ message: msg }, { status: 201 });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }

  const { id: chatId } = await context.params;
  const chat = await prisma.chat.findUnique({ where: { id: chatId } });
  if (!chat || (chat.authorId !== user.id && chat.applicantId !== user.id)) {
    return NextResponse.json({ error: "Чат не найден" }, { status: 404 });
  }
  if (await hasBlockBetween(chat.authorId, chat.applicantId)) {
    return NextResponse.json({ error: "Чат недоступен" }, { status: 403 });
  }
  if (isChatExpired(chat.status, chat.expiresAt)) {
    return NextResponse.json({ error: "Чат уже истёк" }, { status: 410 });
  }

  const parsed = patchSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Некорректные данные" }, { status: 400 });
  }

  const { messageId, action } = parsed.data;
  const msg = await prisma.chatMessage.findFirst({
    where: { id: messageId, chatId },
  });
  if (!msg) {
    return NextResponse.json({ error: "Сообщение не найдено" }, { status: 404 });
  }

  if (action === "REVOKE") {
    if (msg.senderId !== user.id || msg.kind !== "HIDDEN_PHOTO") {
      return NextResponse.json({ error: "Нельзя отозвать чужое фото" }, { status: 403 });
    }
    await prisma.chatMessage.update({
      where: { id: msg.id },
      data: { isRevoked: true },
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "DECLINE_REQUEST") {
    if (msg.senderId === user.id || msg.kind !== "PHOTO_REQUEST") {
      return NextResponse.json({ error: "Нельзя отклонить этот запрос" }, { status: 403 });
    }
    await prisma.chatMessage.update({
      where: { id: msg.id },
      data: { requestStatus: "DECLINED" },
    });
    await notifyUser({
      userId: msg.senderId,
      kind: "photo_declined",
      path: `/chats/${chatId}`,
      vars: { senderName: user.profile?.displayName },
    });
    return NextResponse.json({ ok: true });
  }

  // MARK_VIEWED: recipient opens a view-once photo. The origin is never sent
  // in the message payload; it is returned here once and only stays fetchable
  // for a short grace window so the image can load.
  if (msg.kind !== "HIDDEN_PHOTO" || msg.senderId === user.id || !msg.viewOnce || !msg.photoId) {
    return NextResponse.json({ error: "Некорректное действие" }, { status: 400 });
  }
  if (msg.viewedAt) {
    return NextResponse.json({ error: "Одноразовое фото уже просмотрено" }, { status: 409 });
  }

  const claimed = await prisma.chatMessage.updateMany({
    where: { id: msg.id, viewedAt: null },
    data: { viewedAt: new Date() },
  });
  if (claimed.count === 0) {
    return NextResponse.json({ error: "Одноразовое фото уже просмотрено" }, { status: 409 });
  }

  await notifyUser({
    userId: msg.senderId,
    kind: "photo_viewed",
    path: `/chats/${chatId}`,
  });

  return NextResponse.json({
    ok: true,
    url: `/api/media/${msg.photoId}?variant=original`,
  });
}
