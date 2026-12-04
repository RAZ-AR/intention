import { describe, it, expect } from "vitest";
import {
  canSelectApplicant,
  computeSelectionDeadline,
  MAX_LISTING_BODY_LENGTH,
  validateListingBody,
  validateNewListingWindow,
  validatePreSelectionMessage,
} from "./listing-lifecycle";

describe("listing-lifecycle", () => {
  it("computes selection deadline 30 or 60 minutes before meeting start", () => {
    const startsAt = new Date("2026-12-02T20:00:00.000Z");
    expect(computeSelectionDeadline(startsAt, 60).toISOString()).toBe(
      "2026-12-02T19:00:00.000Z"
    );
    expect(computeSelectionDeadline(startsAt, 30).toISOString()).toBe(
      "2026-12-02T19:30:00.000Z"
    );
  });

  it("enforces listing body length <= 500 chars", () => {
    expect(validateListingBody("Коротко").ok).toBe(false);
    expect(validateListingBody("a".repeat(MAX_LISTING_BODY_LENGTH)).ok).toBe(true);
    expect(validateListingBody("a".repeat(MAX_LISTING_BODY_LENGTH + 1)).ok).toBe(false);
  });

  it("rejects selection after deadline", () => {
    const deadline = new Date("2026-12-02T19:00:00.000Z");
    expect(canSelectApplicant("ACTIVE", deadline, new Date("2026-12-02T18:55:00.000Z")).ok).toBe(
      true
    );
    expect(canSelectApplicant("ACTIVE", deadline, new Date("2026-12-02T19:01:00.000Z")).ok).toBe(
      false
    );
  });

  it("validates new listing window against lead time", () => {
    const now = new Date("2026-12-02T18:00:00.000Z");
    // Meeting in 50 mins with 60 min lead -> deadline already passed
    expect(
      validateNewListingWindow(new Date("2026-12-02T18:50:00.000Z"), 60, now).ok
    ).toBe(false);
    // Meeting in 90 mins with 60 min lead -> 30 mins until deadline -> valid
    expect(
      validateNewListingWindow(new Date("2026-12-02T19:30:00.000Z"), 60, now).ok
    ).toBe(true);
  });

  it("enforces author-initiated 3-question cap before selection", () => {
    // Applicant cannot message first
    const applicantFirst = validatePreSelectionMessage({
      senderRole: "APPLICANT",
      authorQuestionsCount: 0,
      existingMessages: [],
      body: "Привет!",
    });
    expect(applicantFirst.ok).toBe(false);

    // Author asks question #1
    const q1 = validatePreSelectionMessage({
      senderRole: "AUTHOR",
      authorQuestionsCount: 0,
      existingMessages: [],
      body: "Удобно в центре в 20:00?",
    });
    expect(q1.ok).toBe(true);
    if (q1.ok) {
      expect(q1.questionIndex).toBe(1);
      expect(q1.role).toBe("AUTHOR_QUESTION");
    }

    // Applicant answers question #1
    const a1 = validatePreSelectionMessage({
      senderRole: "APPLICANT",
      authorQuestionsCount: 1,
      existingMessages: [{ role: "AUTHOR_QUESTION", questionIndex: 1 }],
      body: "Да, отлично!",
    });
    expect(a1.ok).toBe(true);
    if (a1.ok) {
      expect(a1.questionIndex).toBe(1);
      expect(a1.role).toBe("APPLICANT_ANSWER");
    }

    // Applicant cannot send a second message without a new author question
    const a1Dup = validatePreSelectionMessage({
      senderRole: "APPLICANT",
      authorQuestionsCount: 1,
      existingMessages: [
        { role: "AUTHOR_QUESTION", questionIndex: 1 },
        { role: "APPLICANT_ANSWER", questionIndex: 1 },
      ],
      body: "Ещё хотел добавить...",
    });
    expect(a1Dup.ok).toBe(false);

    // Author blocked on 4th question
    const q4 = validatePreSelectionMessage({
      senderRole: "AUTHOR",
      authorQuestionsCount: 3,
      existingMessages: [
        { role: "AUTHOR_QUESTION", questionIndex: 1 },
        { role: "AUTHOR_QUESTION", questionIndex: 2 },
        { role: "AUTHOR_QUESTION", questionIndex: 3 },
      ],
      body: "Четвёртый вопрос?",
    });
    expect(q4.ok).toBe(false);
  });
});
