import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { canSelectApplicant } from "@/lib/domain/listing-lifecycle";
import { computeChatExpiresAt } from "@/lib/domain/chat-lifecycle";
import { listingVars, notifyMany } from "@/lib/telegram-notify";

class SelectionConflictError extends Error {}

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }

  const { id: applicationId } = await context.params;
  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    include: { listing: true },
  });

  if (!application || application.listing.authorId !== user.id) {
    return NextResponse.json({ error: "Отклик не найден" }, { status: 404 });
  }
  if (application.status !== "PENDING") {
    return NextResponse.json({ error: "Этот отклик уже обработан" }, { status: 400 });
  }

  const check = canSelectApplicant(
    application.listing.status,
    application.listing.selectionDeadlineAt
  );
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: 400 });
  }

  const expiresAt = computeChatExpiresAt(application.listing.startsAt);

  // Остальные отклики после выбора получат весточку — собираем их до сделки.
  const otherPending = await prisma.application.findMany({
    where: {
      listingId: application.listingId,
      id: { not: application.id },
      status: "PENDING",
    },
    select: { applicantId: true },
  });

  try {
    const chat = await prisma.$transaction(async (tx) => {
      // Claim the listing atomically. Only one concurrent request can win.
      const listingClaim = await tx.listing.updateMany({
        where: {
          id: application.listingId,
          status: "ACTIVE",
          selectionDeadlineAt: { gt: new Date() },
        },
        data: {
          status: "MATCHED",
          selectedApplicationId: application.id,
        },
      });
      if (listingClaim.count === 0) {
        throw new SelectionConflictError(
          "Объявление уже не активно или дедлайн выбора прошёл"
        );
      }

      // Claim the application itself; guards against two selects racing.
      const applicationClaim = await tx.application.updateMany({
        where: { id: application.id, status: "PENDING" },
        data: { status: "SELECTED" },
      });
      if (applicationClaim.count === 0) {
        throw new SelectionConflictError("Этот отклик уже обработан");
      }

      await tx.application.updateMany({
        where: {
          listingId: application.listingId,
          id: { not: application.id },
          status: "PENDING",
        },
        data: { status: "NOT_SELECTED" },
      });

      return tx.chat.create({
        data: {
          listingId: application.listingId,
          authorId: application.listing.authorId,
          applicantId: application.applicantId,
          status: "EPHEMERAL",
          expiresAt,
        },
      });
    });

    await notifyMany([
      {
        userId: application.applicantId,
        kind: "selected",
        path: `/chats/${chat.id}`,
        vars: {
          ...listingVars(application.listing),
          senderName: user.profile?.displayName,
        },
      },
      ...otherPending.map((other) => ({
        userId: other.applicantId,
        kind: "not_selected" as const,
        path: "/requests",
        vars: listingVars(application.listing),
      })),
    ]);

    return NextResponse.json({ ok: true, chatId: chat.id, expiresAt: chat.expiresAt });
  } catch (error) {
    if (error instanceof SelectionConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Кандидат уже выбран" }, { status: 409 });
    }
    throw error;
  }
}

// Decline (by author) or Withdraw (by applicant)
export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }

  const { id: applicationId } = await context.params;
  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    include: { listing: true },
  });

  if (!application) {
    return NextResponse.json({ error: "Отклик не найден" }, { status: 404 });
  }

  const isAuthor = application.listing.authorId === user.id;
  const isApplicant = application.applicantId === user.id;
  if (!isAuthor && !isApplicant) {
    return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
  }

  if (application.status !== "PENDING") {
    return NextResponse.json({ error: "Отклик уже обработан" }, { status: 400 });
  }

  const updated = await prisma.application.updateMany({
    where: { id: application.id, status: "PENDING" },
    data: { status: isAuthor ? "DECLINED" : "WITHDRAWN" },
  });
  if (updated.count === 0) {
    return NextResponse.json({ error: "Отклик уже обработан" }, { status: 409 });
  }

  const vars = listingVars(application.listing);
  if (isAuthor) {
    await notifyMany([
      {
        userId: application.applicantId,
        kind: "declined",
        path: "/requests",
        vars: { ...vars, senderName: user.profile?.displayName },
      },
    ]);
  } else {
    await notifyMany([
      {
        userId: application.listing.authorId,
        kind: "withdrawn",
        path: "/requests",
        vars: { ...vars, senderName: user.profile?.displayName },
      },
    ]);
  }

  return NextResponse.json({ ok: true });
}
