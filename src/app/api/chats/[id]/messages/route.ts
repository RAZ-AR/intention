import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { isChatExpired } from "@/lib/domain/chat-lifecycle";
import { hasBlockBetween } from "@/lib/blocking";
import {
  canViewIntimateParams,
  computeSecretMatchPreferences,
} from "@/lib/domain/privacy";
import { notifyUser } from "@/lib/telegram-notify";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }

  const { id } = await context.params;
  const chat = await prisma.chat.findUnique({
    where: { id },
    include: {
      listing: {
        select: {
          id: true,
          body: true,
          intention: true,
          startsAt: true,
          district: true,
          stops: true,
        },
      },
      author: {
        select: {
          id: true,
          isVerified: true,
          ratingAvg: true,
          profile: true,
          photos: {
            where: { isHidden: false },
            orderBy: { order: "asc" },
            take: 1,
            select: { id: true },
          },
        },
      },
      applicant: {
        select: {
          id: true,
          isVerified: true,
          ratingAvg: true,
          profile: true,
          photos: {
            where: { isHidden: false },
            orderBy: { order: "asc" },
            take: 1,
            select: { id: true },
          },
        },
      },
      messages: { orderBy: { createdAt: "desc" }, take: 200 },
    },
  });

  if (!chat || (chat.authorId !== user.id && chat.applicantId !== user.id)) {
    return NextResponse.json({ error: "Чат не найден" }, { status: 404 });
  }

  if (await hasBlockBetween(chat.authorId, chat.applicantId)) {
    return NextResponse.json({ error: "Чат недоступен" }, { status: 403 });
  }

  if (isChatExpired(chat.status, chat.expiresAt)) {
    if (chat.status === "EPHEMERAL") {
      await prisma.$transaction([
        prisma.chatMessage.deleteMany({ where: { chatId: chat.id } }),
        prisma.chat.update({
          where: { id: chat.id },
          data: { status: "EXPIRED_DELETED" },
        }),
      ]);
    }
    return NextResponse.json(
      { error: "Срок действия чата (12 часов после встречи) истёк — сообщения удалены", expired: true },
      { status: 410 }
    );
  }

  const isAuthor = chat.authorId === user.id;
  const peer = isAuthor ? chat.applicant : chat.author;
  const meParticipant = isAuthor ? chat.author : chat.applicant;

  const existingReview = await prisma.meetingReview.findUnique({
    where: {
      listingId_reviewerId: {
        listingId: chat.listingId,
        reviewerId: user.id,
      },
    },
    select: { id: true },
  });

  const myHiddenPhotos = await prisma.userPhoto.findMany({
    where: { userId: user.id, isHidden: true },
    orderBy: { order: "asc" },
    select: { id: true },
  });

  const sharedPreferences = computeSecretMatchPreferences(
    meParticipant.profile?.preferences,
    peer.profile?.preferences
  );

  const showIntimate = canViewIntimateParams(
    peer.profile?.intimatePrivacy,
    "MATCHED_CHAT"
  );

  return NextResponse.json({
    chat: {
      id: chat.id,
      status: chat.status,
      expiresAt: chat.expiresAt,
      iSaved: isAuthor ? Boolean(chat.authorSavedAt) : Boolean(chat.applicantSavedAt),
      peerSaved: isAuthor ? Boolean(chat.applicantSavedAt) : Boolean(chat.authorSavedAt),
      listing: chat.listing,
      sharedPreferences,
      myHiddenPhotos: myHiddenPhotos.map((p) => ({
        id: p.id,
        url: `/api/media/${p.id}?variant=original`,
      })),
      peer: {
        id: peer.id,
        displayName: peer.profile?.displayName ?? "Собеседник",
        age: peer.profile?.age ?? null,
        isVerified: peer.isVerified,
        ratingAvg: peer.ratingAvg,
        heightCm: peer.profile?.heightCm ?? null,
        weightKg: peer.profile?.weightKg ?? null,
        bodyType: peer.profile?.bodyType ?? null,
        chestSize: showIntimate ? peer.profile?.chestSize ?? null : null,
        penisSizeCm: showIntimate ? peer.profile?.penisSizeCm ?? null : null,
        avatarUrl: peer.photos[0]
          ? `/api/media/${peer.photos[0].id}?variant=original`
          : null,
      },
      hasReviewed: Boolean(existingReview),
      myUserId: user.id,
      messages: [...chat.messages].reverse().map((m) => {
        // View-once originals are never exposed in the payload. The recipient
        // receives a short-lived URL from MARK_VIEWED instead.
        const isViewOnceRecipient = m.viewOnce && m.senderId !== user.id;
        return {
          id: m.id,
          senderId: m.senderId,
          kind: m.kind,
          body: m.body,
          photoId: m.photoId,
          photoUrl:
            m.photoId && !m.isRevoked && !isViewOnceRecipient
              ? `/api/media/${m.photoId}?variant=original`
              : null,
          photoBlurredUrl:
            m.photoId && !m.isRevoked
              ? `/api/media/${m.photoId}?variant=blurred`
              : null,
          viewOnce: m.viewOnce,
          viewedAt: m.viewedAt,
          isRevoked: m.isRevoked,
          requestStatus: m.requestStatus,
          createdAt: m.createdAt,
        };
      }),
    },
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }

  const { id } = await context.params;
  const { body } = (await request.json()) as { body?: string };
  const trimmed = (body ?? "").trim();

  if (!trimmed || trimmed.length > 1000) {
    return NextResponse.json(
      { error: "Сообщение должно быть от 1 до 1000 символов" },
      { status: 400 }
    );
  }

  const chat = await prisma.chat.findUnique({ where: { id } });
  if (!chat || (chat.authorId !== user.id && chat.applicantId !== user.id)) {
    return NextResponse.json({ error: "Чат не найден" }, { status: 404 });
  }

  if (await hasBlockBetween(chat.authorId, chat.applicantId)) {
    return NextResponse.json({ error: "Чат недоступен" }, { status: 403 });
  }

  if (isChatExpired(chat.status, chat.expiresAt)) {
    return NextResponse.json({ error: "Чат уже истёк и удалён" }, { status: 410 });
  }

  const message = await prisma.chatMessage.create({
    data: {
      chatId: chat.id,
      senderId: user.id,
      kind: "TEXT",
      body: trimmed,
    },
  });

  await prisma.chat.update({
    where: { id: chat.id },
    data: { updatedAt: new Date() },
  });

  // Содержание чата в Telegram не уносим — только факт нового сообщения.
  await notifyUser({
    userId: chat.authorId === user.id ? chat.applicantId : chat.authorId,
    kind: "chat_message",
    path: `/chats/${chat.id}`,
    vars: { senderName: user.profile?.displayName },
  });

  return NextResponse.json({ message }, { status: 201 });
}
