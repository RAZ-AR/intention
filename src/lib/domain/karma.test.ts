import { describe, it, expect } from "vitest";
import {
  canSubmitReview,
  clampKarma,
  computeBayesianRating,
  validateReviewScores,
} from "./karma";

describe("karma and ratings", () => {
  it("validates 5 criteria in 1..10 integer range", () => {
    expect(
      validateReviewScores({
        punctuality: 10,
        accuracy: 8,
        boundaries: 10,
        communication: 9,
        trust: 9,
      })
    ).toBe(true);

    expect(
      validateReviewScores({
        punctuality: 11,
        accuracy: 8,
        boundaries: 10,
        communication: 9,
        trust: 9,
      })
    ).toBe(false);
  });

  it("applies Bayesian smoothing so a single 10/10 review does not jump straight to 10.0", () => {
    const oneReview = computeBayesianRating([
      { punctuality: 10, accuracy: 10, boundaries: 10, communication: 10, trust: 10 },
    ]);
    expect(oneReview.ratingsCount).toBe(1);
    expect(oneReview.ratingAvg).toBeGreaterThan(7.5);
    expect(oneReview.ratingAvg).toBeLessThan(9.0);
  });

  it("clamps karma within [0, 200]", () => {
    expect(clampKarma(-20)).toBe(0);
    expect(clampKarma(250)).toBe(200);
    expect(clampKarma(115)).toBe(115);
  });

  it("enforces review window starting 1h after meeting start", () => {
    const startsAt = new Date("2026-12-02T20:00:00.000Z");
    expect(canSubmitReview(startsAt, new Date("2026-12-02T20:30:00.000Z")).ok).toBe(false);
    expect(canSubmitReview(startsAt, new Date("2026-12-02T21:15:00.000Z")).ok).toBe(true);
  });
});
