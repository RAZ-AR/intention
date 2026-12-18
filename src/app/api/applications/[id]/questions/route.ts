import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { validatePreSelectionMessage } from "@/lib/domain/listing-lifecycle";
import { listingVars, notifyUser } from "@/lib/telegram-notify";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }

  const { id: applicationId } = await context.params;
  const { body } = (await request.json()) as { body?: string };

  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    include: {
      listing: true,
      messages: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!application) {
    return NextResponse.json({ error: "Отклик не найден" }, { status: 404 });
  }
  if (application.status !== "PENDING" || application.listing.status !== "ACTIVE") {
    return NextResponse.json(
      { error: "Вопросы до выбора доступны только для активных откликов" },
      { status: 400 }
    );
  }

  const isAuthor = application.listing.authorId === user.id;
  const isApplicant = application.applicantId === user.id;
  if (!isAuthor && !isApplicant) {
    return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
  }

  const check = validatePreSelectionMessage({
    senderRole: isAuthor ? "AUTHOR" : "APPLICANT",
    authorQuestionsCount: application.authorQuestionsCount,
    existingMessages: application.messages.map((m) => ({
      role: m.role,
      questionIndex: m.questionIndex,
    })),
    body: body ?? "",
  });

  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: 400 });
  }

  const message = await prisma.$transaction(async (tx) => {
    const created = await tx.preSelectionMessage.create({
      data: {
        applicationId: application.id,
        senderId: user.id,
        role: check.role,
        questionIndex: check.questionIndex,
        body: (body ?? "").trim(),
      },
    });

    if (check.role === "AUTHOR_QUESTION") {
      await tx.application.update({
        where: { id: application.id },
        data: { authorQuestionsCount: check.nextAuthorQuestionsCount },
      });
    }

    return created;
  });

  await notifyUser({
    userId: isAuthor ? application.applicantId : application.listing.authorId,
    kind: isAuthor ? "question" : "answer",
    path: "/requests",
    vars: {
      ...listingVars(application.listing),
      senderName: user.profile?.displayName,
      preview: message.body,
    },
  });

  return NextResponse.json({ message }, { status: 201 });
}
