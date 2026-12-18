import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import {
  averageSingleReview,
  canSubmitReview,
  clampKarma,
  computeBayesianRating,
  KARMA_DELTAS,
} from "@/lib/domain/karma";
import { listingVars, notifyMany } from "@/lib/telegram-notify";

const reviewSchema = z.object({
  listingId: z.string(),
  punctuality: z.number().int().min(1).max(10),
  accuracy: z.number().int().min(1).max(10),
  boundaries: z.number().int().min(1).max(10),
  communication: z.number().int().min(1).max(10),
  trust: z.number().int().min(1).max(10),
});

async function recalculateUserRating(userId: string) {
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
    data: {
      ratingAvg: stats.ratingAvg,
      ratingsCount: stats.ratingsCount,
    },
  });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }

  const json = await request.json();
  const parsed = reviewSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Оцените все 5 критериев от 1 до 10" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const chat = await prisma.chat.findUnique({
    where: { listingId: data.listingId },
    include: { listing: true },
  });

  if (!chat || (chat.authorId !== user.id && chat.applicantId !== user.id)) {
    return NextResponse.json({ error: "Встреча не найдена" }, { status: 404 });
  }

  // Allow immediate testing in dev; enforce startsAt+1h in production
  if (process.env.NODE_ENV === "production") {
    const windowCheck = canSubmitReview(chat.listing.startsAt);
    if (!windowCheck.ok) {
      return NextResponse.json({ error: windowCheck.error }, { status: 400 });
    }
  }

  const targetUserId = chat.authorId === user.id ? chat.applicantId : chat.authorId;

  const existing = await prisma.meetingReview.findUnique({
    where: {
      listingId_reviewerId: {
        listingId: data.listingId,
        reviewerId: user.id,
      },
    },
  });
  if (existing) {
    return NextResponse.json({ error: "Вы уже оценили эту встречу" }, { status: 409 });
  }

  const counterpartReview = await prisma.meetingReview.findUnique({
    where: {
      listingId_reviewerId: {
        listingId: data.listingId,
        reviewerId: targetUserId,
      },
    },
  });

  const shouldRevealNow = Boolean(counterpartReview);

  await prisma.$transaction(async (tx) => {
    await tx.meetingReview.create({
      data: {
        listingId: data.listingId,
        reviewerId: user.id,
        targetUserId,
        punctuality: data.punctuality,
        accuracy: data.accuracy,
        boundaries: data.boundaries,
        communication: data.communication,
        trust: data.trust,
        isRevealed: shouldRevealNow,
      },
    });

    if (shouldRevealNow && counterpartReview) {
      await tx.meetingReview.update({
        where: { id: counterpartReview.id },
        data: { isRevealed: true },
      });

      await tx.listing.update({
        where: { id: data.listingId },
        data: { status: "COMPLETED" },
      });

      // Reward positive meetings (+5 karma) for both sides if avg >= 7
      const targetAvg = averageSingleReview(data);
      const reviewerAvg = averageSingleReview(counterpartReview);

      if (targetAvg >= 7) {
        const targetUser = await tx.user.findUnique({ where: { id: targetUserId } });
        if (targetUser) {
          await tx.user.update({
            where: { id: targetUserId },
            data: { karmaScore: clampKarma(targetUser.karmaScore + KARMA_DELTAS.GOOD_MEETING) },
          });
          await tx.karmaEvent.create({
            data: {
              userId: targetUserId,
              delta: KARMA_DELTAS.GOOD_MEETING,
              reason: "Успешная встреча с высокой оценкой",
              refId: data.listingId,
            },
          });
        }
      }

      if (reviewerAvg >= 7) {
        const meUser = await tx.user.findUnique({ where: { id: user.id } });
        if (meUser) {
          await tx.user.update({
            where: { id: user.id },
            data: { karmaScore: clampKarma(meUser.karmaScore + KARMA_DELTAS.GOOD_MEETING) },
          });
          await tx.karmaEvent.create({
            data: {
              userId: user.id,
              delta: KARMA_DELTAS.GOOD_MEETING,
              reason: "Успешная встреча с высокой оценкой",
              refId: data.listingId,
            },
          });
        }
      }
    }
  });

  if (shouldRevealNow) {
    await Promise.all([
      recalculateUserRating(targetUserId),
      recalculateUserRating(user.id),
    ]);
    const vars = listingVars(chat.listing);
    await notifyMany([
      { userId: targetUserId, kind: "review_opened", path: "/profile", vars },
      { userId: user.id, kind: "review_opened", path: "/profile", vars },
    ]);
  }

  return NextResponse.json({
    ok: true,
    revealed: shouldRevealNow,
    message: shouldRevealNow
      ? "Обе оценки получены — рейтинг и карма обновлены!"
      : "Оценка сохранена! Она откроется, как только собеседник тоже поставит оценку (или через 48 ч).",
  });
}
