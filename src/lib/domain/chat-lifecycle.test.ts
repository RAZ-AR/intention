import { describe, it, expect } from "vitest";
import {
  computeChatExpiresAt,
  computeSaveChatTransition,
  isChatAccessible,
  isChatExpired,
} from "./chat-lifecycle";

describe("chat-lifecycle", () => {
  it("sets chat expiration to exactly 12 hours after meeting start", () => {
    const startsAt = new Date("2026-12-02T20:00:00.000Z");
    expect(computeChatExpiresAt(startsAt).toISOString()).toBe(
      "2026-12-03T08:00:00.000Z"
    );
  });

  it("keeps chat EPHEMERAL when only one participant clicks save, and SAVED when both do", () => {
    const expiresAt = new Date("2026-12-03T08:00:00.000Z");
    const t1 = new Date("2026-12-02T22:00:00.000Z");
    const t2 = new Date("2026-12-02T23:00:00.000Z");

    const step1 = computeSaveChatTransition({
      status: "EPHEMERAL",
      expiresAt,
      isAuthor: true,
      authorSavedAt: null,
      applicantSavedAt: null,
      now: t1,
    });
    expect(step1.ok).toBe(true);
    if (step1.ok) {
      expect(step1.nextStatus).toBe("EPHEMERAL");
      expect(step1.authorSavedAt).toEqual(t1);
      expect(step1.applicantSavedAt).toBeNull();
    }

    const step2 = computeSaveChatTransition({
      status: "EPHEMERAL",
      expiresAt,
      isAuthor: false,
      authorSavedAt: t1,
      applicantSavedAt: null,
      now: t2,
    });
    expect(step2.ok).toBe(true);
    if (step2.ok) {
      expect(step2.nextStatus).toBe("SAVED");
      expect(step2.mutuallySavedNow).toBe(true);
    }
  });

  it("blocks saving after 12h expiration and treats SAVED chats as non-expiring", () => {
    const expiresAt = new Date("2026-12-03T08:00:00.000Z");
    const after = new Date("2026-12-03T08:05:00.000Z");

    expect(isChatExpired("EPHEMERAL", expiresAt, after)).toBe(true);
    expect(isChatExpired("SAVED", expiresAt, after)).toBe(false);

    const lateSave = computeSaveChatTransition({
      status: "EPHEMERAL",
      expiresAt,
      isAuthor: true,
      authorSavedAt: null,
      applicantSavedAt: null,
      now: after,
    });
    expect(lateSave.ok).toBe(false);
  });

  it("grants media access only to saved or still-live ephemeral chats", () => {
    const expiresAt = new Date("2026-12-03T08:00:00.000Z");
    const before = new Date("2026-12-03T07:59:00.000Z");
    const after = new Date("2026-12-03T08:01:00.000Z");

    expect(isChatAccessible("EPHEMERAL", expiresAt, before)).toBe(true);
    expect(isChatAccessible("EPHEMERAL", expiresAt, after)).toBe(false);
    expect(isChatAccessible("SAVED", expiresAt, after)).toBe(true);
    expect(isChatAccessible("EXPIRED_DELETED", expiresAt, before)).toBe(false);
  });
});
