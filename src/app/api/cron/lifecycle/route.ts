import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCronSecret, safeEqualStrings } from "@/lib/config";
import {
  clampKarma,
  computeBayesianRating,
  KARMA_DELTAS,
  REVIEW_REVEAL_TIMEOUT_HOURS,
} from "@/lib/domain/karma";
import { listingVars, notifyMany, notifyUser } from "@/lib/telegram-notify";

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

  // 0. Reminder: selection deadline within 30 minutes and not sent yet.
  // Claim first (updateMany on the null flag) so a double run never double-sends.
  const soonListings = await prisma.listing.findMany({
    where: {
      status: "ACTIVE",
      deadlineReminderSentAt: null,
      selectionDeadlineAt: { gt: now, lte: new Date(now.getTime() + 30 * 60 * 1000) },
    },
    select: {
      id: true,
      authorId: true,
      intention: true,
      city: true,
      district: true,
      startsAt: true,
      selectionDeadlineAt: true,
    },
  });

  let reminded = 0;
  for (const listing of soonListings) {
    const claimed = await prisma.listing.updateMany({
      where: { id: listing.id, status: "ACTIVE", deadlineReminderSentAt: null },
      data: { deadlineReminderSentAt: now },
    });
    if (claimed.count === 0) continue;
    reminded++;
    await notifyUser({
      userId: listing.authorId,
      kind: "deadline_soon",
      path: "/requests",
      vars: listingVars(listing),
    });
  }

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
    const pendingApplicants = hadApplicants
      ? await prisma.application.findMany({
          where: { listingId: listing.id, status: "PENDING" },
          select: { applicantId: true },
        })
      : [];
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

    const vars = listingVars(listing);
    await notifyMany([
      {
        userId: listing.authorId,
        kind: hadApplicants ? "expired_no_selection" : "expired_no_applicants",
        path: "/requests",
        vars,
      },
      ...pendingApplicants.map((a) => ({
        userId: a.applicantId,
        kind: "expired_applicant" as const,
        path: "/",
        vars,
      })),
    ]);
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

    await notifyMany(
      affectedUsers.map((userId) => ({
        userId,
        kind: "review_opened" as const,
        path: "/profile",
      }))
    );
  }

  return NextResponse.json({
    ok: true,
    reminded,
    expiredNoApplicants,
    expiredNoSelection,
    purgedChats: expiredChats.length,
    revealedReviews: staleReviews.length,
  });
}
