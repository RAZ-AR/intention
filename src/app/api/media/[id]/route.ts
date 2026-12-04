import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { readMediaKey } from "@/lib/media";
import {
  isChatAccessible,
  VIEW_ONCE_GRACE_MS,
} from "@/lib/domain/chat-lifecycle";

async function canViewerAccessHiddenPhoto(params: {
  viewerId: string | null;
  photoId: string;
  photoOwnerId: string;
  variant: "original" | "blurred";
}): Promise<boolean> {
  const { viewerId, photoId, photoOwnerId, variant } = params;
  if (!viewerId) return false;
  if (viewerId === photoOwnerId) return true;

  // Must be explicitly shared in a live chat via a non-revoked HIDDEN_PHOTO message
  const sharedMsg = await prisma.chatMessage.findFirst({
    where: {
      photoId,
      kind: "HIDDEN_PHOTO",
      isRevoked: false,
      chat: { OR: [{ authorId: viewerId }, { applicantId: viewerId }] },
    },
    select: {
      viewOnce: true,
      viewedAt: true,
      chat: { select: { status: true, expiresAt: true } },
    },
  });

  if (!sharedMsg) return false;
  if (!isChatAccessible(sharedMsg.chat.status, sharedMsg.chat.expiresAt)) {
    return false;
  }

  if (variant === "blurred") return true;
  if (!sharedMsg.viewOnce) return true;

  // View-once originals are served only during the short window right after
  // the recipient marked the photo as viewed. Later requests are denied, even
  // if the URL leaks.
  if (!sharedMsg.viewedAt) return false;
  return Date.now() - sharedMsg.viewedAt.getTime() <= VIEW_ONCE_GRACE_MS;
}

async function canViewerSeePublicOriginal(
  viewerId: string | null,
  photoOwnerId: string
): Promise<boolean> {
  const ownerProfile = await prisma.userProfile.findUnique({
    where: { userId: photoOwnerId },
    select: { photoPrivacy: true },
  });

  if (ownerProfile?.photoPrivacy === "PUBLIC") return true;
  if (!viewerId) return false;
  if (viewerId === photoOwnerId) return true;

  // Only live chats grant access to originals; expired ephemeral chats do not.
  const sharedChat = await prisma.chat.findFirst({
    where: {
      OR: [
        { authorId: viewerId, applicantId: photoOwnerId },
        { authorId: photoOwnerId, applicantId: viewerId },
      ],
      AND: [
        {
          OR: [
            { status: "SAVED" },
            { status: "EPHEMERAL", expiresAt: { gt: new Date() } },
          ],
        },
      ],
    },
    select: { id: true },
  });
  if (sharedChat) return true;

  if (ownerProfile?.photoPrivacy === "BLUR_UNTIL_APPLY") {
    const application = await prisma.application.findFirst({
      where: {
        applicantId: photoOwnerId,
        listing: { authorId: viewerId },
        status: { in: ["PENDING", "SELECTED"] },
      },
      select: { id: true },
    });
    if (application) return true;
  }

  return false;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const requestedVariant = searchParams.get("variant") === "original" ? "original" : "blurred";

  const photo = await prisma.userPhoto.findUnique({ where: { id } });
  if (!photo) {
    return NextResponse.json({ error: "Фото не найдено" }, { status: 404 });
  }

  const viewer = await getSessionUser();

  // Hidden album photos require explicit chat share (even for blurred preview)
  if (photo.isHidden) {
    const allowed = await canViewerAccessHiddenPhoto({
      viewerId: viewer?.id ?? null,
      photoId: photo.id,
      photoOwnerId: photo.userId,
      variant: requestedVariant,
    });
    if (!allowed) {
      return NextResponse.json(
        { error: "Скрытое фото недоступно или доступ отозван владельцем" },
        { status: 403 }
      );
    }
    const keyToRead = requestedVariant === "original" ? photo.originalKey : photo.blurredKey;
    const buffer = await readMediaKey(keyToRead);
    if (!buffer) {
      return NextResponse.json({ error: "Файл изображения отсутствует" }, { status: 404 });
    }
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "no-store",
      },
    });
  }

  let keyToRead = photo.blurredKey;
  if (requestedVariant === "original") {
    const allowed = await canViewerSeePublicOriginal(viewer?.id ?? null, photo.userId);
    if (!allowed) {
      return NextResponse.json(
        { error: "Доступ к оригиналу фото ограничен настройками приватности" },
        { status: 403 }
      );
    }
    keyToRead = photo.originalKey;
  }

  const buffer = await readMediaKey(keyToRead);
  if (!buffer) {
    return NextResponse.json({ error: "Файл изображения отсутствует" }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": requestedVariant === "original" ? "private, max-age=60" : "public, max-age=3600",
    },
  });
}
