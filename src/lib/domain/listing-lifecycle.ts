export const MAX_LISTING_BODY_LENGTH = 500;
export const MAX_ACTIVE_LISTINGS_PER_USER = 2;
export const ALLOWED_SELECTION_LEAD_MINUTES = [30, 60] as const;
export const MAX_AUTHOR_QUESTIONS = 3;
export const MAX_PRE_SELECTION_MSG_LENGTH = 300;
export const MIN_MINUTES_UNTIL_DEADLINE = 5;

export type SelectionLeadMinutes = (typeof ALLOWED_SELECTION_LEAD_MINUTES)[number];

export function isValidLeadMinutes(value: number): value is SelectionLeadMinutes {
  return (ALLOWED_SELECTION_LEAD_MINUTES as readonly number[]).includes(value);
}

export function computeSelectionDeadline(
  startsAt: Date,
  leadMinutes: SelectionLeadMinutes
): Date {
  return new Date(startsAt.getTime() - leadMinutes * 60 * 1000);
}

export function validateNewListingWindow(
  startsAt: Date,
  leadMinutes: SelectionLeadMinutes,
  now: Date = new Date()
): { ok: true; selectionDeadlineAt: Date } | { ok: false; error: string } {
  if (Number.isNaN(startsAt.getTime())) {
    return { ok: false, error: "Некорректная дата и время встречи" };
  }
  const selectionDeadlineAt = computeSelectionDeadline(startsAt, leadMinutes);
  const minDeadline = new Date(now.getTime() + MIN_MINUTES_UNTIL_DEADLINE * 60 * 1000);
  if (selectionDeadlineAt < minDeadline) {
    return {
      ok: false,
      error: `До дедлайна выбора (за ${leadMinutes} мин до встречи) должно оставаться минимум ${MIN_MINUTES_UNTIL_DEADLINE} мин`,
    };
  }
  const maxHorizon = new Date(now.getTime() + 72 * 60 * 60 * 1000);
  if (startsAt > maxHorizon) {
    return {
      ok: false,
      error: "Быстрые встречи можно планировать максимум на 72 часа вперёд",
    };
  }
  return { ok: true, selectionDeadlineAt };
}

export function validateListingBody(
  body: string
): { ok: true; trimmed: string } | { ok: false; error: string } {
  const trimmed = body.trim();
  if (trimmed.length < 10) {
    return { ok: false, error: "Опишите встречу чуть подробнее (минимум 10 символов)" };
  }
  if (trimmed.length > MAX_LISTING_BODY_LENGTH) {
    return {
      ok: false,
      error: `Максимум ${MAX_LISTING_BODY_LENGTH} символов (сейчас ${trimmed.length})`,
    };
  }
  return { ok: true, trimmed };
}

export interface PreSelectionValidationInput {
  senderRole: "AUTHOR" | "APPLICANT";
  authorQuestionsCount: number;
  existingMessages: { role: "AUTHOR_QUESTION" | "APPLICANT_ANSWER"; questionIndex: number }[];
  body: string;
}

export function validatePreSelectionMessage(
  input: PreSelectionValidationInput
):
  | {
      ok: true;
      role: "AUTHOR_QUESTION" | "APPLICANT_ANSWER";
      questionIndex: number;
      nextAuthorQuestionsCount: number;
    }
  | { ok: false; error: string } {
  const trimmed = input.body.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: "Сообщение не может быть пустым" };
  }
  if (trimmed.length > MAX_PRE_SELECTION_MSG_LENGTH) {
    return {
      ok: false,
      error: `Максимум ${MAX_PRE_SELECTION_MSG_LENGTH} символов для уточнения`,
    };
  }

  if (input.senderRole === "AUTHOR") {
    if (input.authorQuestionsCount >= MAX_AUTHOR_QUESTIONS) {
      return {
        ok: false,
        error: `Лимит исчерпан: можно задать максимум ${MAX_AUTHOR_QUESTIONS} вопроса до выбора`,
      };
    }
    const nextIndex = input.authorQuestionsCount + 1;
    return {
      ok: true,
      role: "AUTHOR_QUESTION",
      questionIndex: nextIndex,
      nextAuthorQuestionsCount: nextIndex,
    };
  }

  // Applicant can only reply after author initiated a question
  if (input.authorQuestionsCount === 0) {
    return {
      ok: false,
      error: "Инициатива вопросов у автора объявления. Дождитесь первого вопроса.",
    };
  }

  // Find latest unanswered question index
  const answeredIndices = new Set(
    input.existingMessages
      .filter((m) => m.role === "APPLICANT_ANSWER")
      .map((m) => m.questionIndex)
  );
  const unanswered = input.existingMessages
    .filter((m) => m.role === "AUTHOR_QUESTION" && !answeredIndices.has(m.questionIndex))
    .sort((a, b) => a.questionIndex - b.questionIndex);

  if (unanswered.length === 0) {
    return {
      ok: false,
      error: "Вы уже ответили на все заданные вопросы. Ожидайте решения автора.",
    };
  }

  return {
    ok: true,
    role: "APPLICANT_ANSWER",
    questionIndex: unanswered[0].questionIndex,
    nextAuthorQuestionsCount: input.authorQuestionsCount,
  };
}

export function canSelectApplicant(
  listingStatus: string,
  selectionDeadlineAt: Date,
  now: Date = new Date()
): { ok: true } | { ok: false; error: string } {
  if (listingStatus !== "ACTIVE") {
    return { ok: false, error: "Объявление уже не активно" };
  }
  if (now > selectionDeadlineAt) {
    return { ok: false, error: "Дедлайн выбора уже прошёл" };
  }
  return { ok: true };
}
