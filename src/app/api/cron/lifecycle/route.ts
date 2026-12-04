import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCronSecret, safeEqualStrings } from "@/lib/config";
import {
  clampKarma,
  computeBayesianRating,
  KARMA_DELTAS,
  REVIEW_REVEAL_TIMEOUT_HOURS,
} from "@/lib/domain/karma";

export async function POST(request: Request) {
  // Fail closed: if a secret is configured it is always required. If it is
  // missing, only non-production environments may run without one.
  const secret = getCronSecret();
  if (secret) {
    const provided = request.headers.get("x-cron-secret") ?? "";
    if (!safeEqualStrings(provided, secret)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  } else if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "CRON_SECRET не настроен" },
      { status: 503 }
    );
  }

  const now = new Date();

  // 1. Expire overdue ACTIVE listings past selectionDeadlineAt
  const overdueListings = await prisma.listing.findMany({
    where: {
      status: "ACTIVE",
      selectionDeadlineAt: { lte: now },
    },
    include: {
      _count: { select: { applications: true } },
      author: { select: { id: true, karmaScore: true } },
    },
  });

  let expiredNoApplicants = 0;
  let expiredNoSelection = 0;

  for (const listing of overdueListings) {
    const hadApplicants = listing._count.applications > 0;
    await prisma.$transaction(async (tx) => {
      await tx.listing.update({
        where: { id: listing.id },
        data: {
          status: hadApplicants ? "EXPIRED_NO_SELECTION" : "EXPIRED_NO_APPLICANTS",
        },
      });

      if (hadApplicants) {
        await tx.application.updateMany({
          where: { listingId: listing.id, status: "PENDING" },
          data: { status: "NOT_SELECTED" },
        });
        await tx.user.update({
          where: { id: listing.authorId },
          data: {
            karmaScore: clampKarma(
              listing.author.karmaScore + KARMA_DELTAS.EXPIRED_NO_SELECTION
            ),
          },
        });
        await tx.karmaEvent.create({
          data: {
            userId: listing.authorId,
            delta: KARMA_DELTAS.EXPIRED_NO_SELECTION,
            reason: "Дедлайн выбора пропущен при наличии откликов",
            refId: listing.id,
          },
        });
      }
    });
    if (hadApplicants) expiredNoSelection++;
    else expiredNoApplicants++;
  }

  // 2. Hard-delete messages of expired ephemeral chats (12h after meeting start)
  const expiredChats = await prisma.chat.findMany({
    where: {
      status: "EPHEMERAL",
      expiresAt: { lte: now },
    },
    select: { id: true },
  });

  for (const chat of expiredChats) {
    await prisma.$transaction([
      prisma.chatMessage.deleteMany({ where: { chatId: chat.id } }),
      prisma.chat.update({
        where: { id: chat.id },
        data: { status: "EXPIRED_DELETED" },
      }),
    ]);
  }

  // 3. Reveal unrevealed double-blind reviews older than 48 hours
  const revealCutoff = new Date(
    now.getTime() - REVIEW_REVEAL_TIMEOUT_HOURS * 60 * 60 * 1000
  );
  const staleReviews = await prisma.meetingReview.findMany({
    where: { isRevealed: false, createdAt: { lte: revealCutoff } },
    select: { id: true, targetUserId: true },
  });

  if (staleReviews.length > 0) {
    await prisma.meetingReview.updateMany({
      where: { id: { in: staleReviews.map((r) => r.id) } },
      data: { isRevealed: true },
    });

    const affectedUsers = Array.from(new Set(staleReviews.map((r) => r.targetUserId)));
    for (const userId of affectedUsers) {
      const revealed = await prisma.meetingReview.findMany({
        where: { targetUserId: userId, isRevealed: true },
        select: {
          punctuality: true,
          accuracy: true,
          boundaries: true,
          communication: true,
          trust: true,
        },
      });
      const stats = computeBayesianRating(revealed);
      await prisma.user.update({
        where: { id: userId },
        data: { ratingAvg: stats.ratingAvg, ratingsCount: stats.ratingsCount },
      });
    }
  }

  return NextResponse.json({
    ok: true,
    expiredNoApplicants,
    expiredNoSelection,
    purgedChats: expiredChats.length,
    revealedReviews: staleReviews.length,
  });
}
