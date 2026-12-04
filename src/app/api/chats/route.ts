import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { isChatExpired } from "@/lib/domain/chat-lifecycle";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }

  const chats = await prisma.chat.findMany({
    where: {
      OR: [{ authorId: user.id }, { applicantId: user.id }],
      status: { in: ["EPHEMERAL", "SAVED"] },
    },
    orderBy: { updatedAt: "desc" },
    include: {
      listing: {
        select: {
          id: true,
          intention: true,
          startsAt: true,
          district: true,
        },
      },
      author: {
        select: {
          id: true,
          isVerified: true,
          ratingAvg: true,
          profile: { select: { displayName: true, age: true } },
          photos: { orderBy: { order: "asc" }, take: 1, select: { id: true } },
        },
      },
      applicant: {
        select: {
          id: true,
          isVerified: true,
          ratingAvg: true,
          profile: { select: { displayName: true, age: true } },
          photos: { orderBy: { order: "asc" }, take: 1, select: { id: true } },
        },
      },
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  const now = new Date();
  const blocks = await prisma.block.findMany({
    where: { OR: [{ blockerId: user.id }, { blockedId: user.id }] },
    select: { blockerId: true, blockedId: true },
  });
  const blockedIds = new Set(
    blocks.map((b) => (b.blockerId === user.id ? b.blockedId : b.blockerId))
  );

  const visible = chats
    .filter((c) => {
      const peerId = c.authorId === user.id ? c.applicantId : c.authorId;
      return !blockedIds.has(peerId) && !isChatExpired(c.status, c.expiresAt, now);
    })
    .map((c) => {
      const isAuthor = c.authorId === user.id;
      const peer = isAuthor ? c.applicant : c.author;
      return {
        id: c.id,
        status: c.status,
        expiresAt: c.expiresAt,
        authorSavedAt: c.authorSavedAt,
        applicantSavedAt: c.applicantSavedAt,
        iSaved: isAuthor ? Boolean(c.authorSavedAt) : Boolean(c.applicantSavedAt),
        peerSaved: isAuthor ? Boolean(c.applicantSavedAt) : Boolean(c.authorSavedAt),
        listing: c.listing,
        peer: {
          id: peer.id,
          displayName: peer.profile?.displayName ?? "Собеседник",
          age: peer.profile?.age ?? null,
          isVerified: peer.isVerified,
          ratingAvg: peer.ratingAvg,
          avatarUrl: peer.photos[0]
            ? `/api/media/${peer.photos[0].id}?variant=original`
            : null,
        },
        lastMessage: c.messages[0] ?? null,
      };
    });

  return NextResponse.json({ chats: visible });
}
