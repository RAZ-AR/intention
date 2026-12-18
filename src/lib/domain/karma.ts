import { DEFAULT_LOCALE, translate, type Locale, type MessageKey } from "@/lib/i18n";

export const RATING_CRITERIA = [
  {
    key: "punctuality",
    label: "Пунктуальность",
    description: "Пришёл вовремя, предупредил о задержке",
  },
  {
    key: "accuracy",
    label: "Соответствие",
    description: "Реальность совпала с профилем и описанием карточки",
  },
  {
    key: "boundaries",
    label: "Уважение границ",
    description: "Соблюдение заявленных стопов и договорённостей",
  },
  {
    key: "communication",
    label: "Комфорт и общение",
    description: "Адекватность, вежливость, лёгкость коммуникации",
  },
  {
    key: "trust",
    label: "Доверие",
    description: "Общее ощущение безопасности и надёжности",
  },
] as const;

export type RatingCriterionKey = (typeof RATING_CRITERIA)[number]["key"];

/** Подпись критерия на нужном языке: ru по умолчанию. */
export function getRatingCriterionLabel(
  key: RatingCriterionKey,
  locale: Locale = DEFAULT_LOCALE
): string {
  const messageKey = `rating.${key}.label` as MessageKey;
  const translated = translate(locale, messageKey);
  if (translated !== messageKey) return translated;
  return RATING_CRITERIA.find((c) => c.key === key)?.label ?? key;
}

export interface ReviewScores {
  punctuality: number;
  accuracy: number;
  boundaries: number;
  communication: number;
  trust: number;
}

export const KARMA_DELTAS = {
  VERIFIED: 10,
  GOOD_MEETING: 5,
  EXPIRED_NO_SELECTION: -15,
  CANCELLED_AFTER_MATCH: -25,
  CONFIRMED_VIOLATION: -40,
} as const;

export const REVIEW_WINDOW_START_AFTER_HOURS = 1;
export const REVIEW_REVEAL_TIMEOUT_HOURS = 48;

const PRIOR_MEAN = 7.5;
const PRIOR_WEIGHT = 3;

export function validateReviewScores(scores: ReviewScores): boolean {
  const vals = [
    scores.punctuality,
    scores.accuracy,
    scores.boundaries,
    scores.communication,
    scores.trust,
  ];
  return vals.every((v) => Number.isInteger(v) && v >= 1 && v <= 10);
}

export function averageSingleReview(scores: ReviewScores): number {
  const sum =
    scores.punctuality +
    scores.accuracy +
    scores.boundaries +
    scores.communication +
    scores.trust;
  return Number((sum / 5).toFixed(2));
}

/**
 * Bayesian smoothed rating across revealed reviews.
 * Prevents single extreme reviews from distorting a user's score.
 */
export function computeBayesianRating(reviews: ReviewScores[]): {
  ratingAvg: number;
  ratingsCount: number;
  breakdown: Record<RatingCriterionKey, number>;
} {
  const n = reviews.length;
  if (n === 0) {
    return {
      ratingAvg: PRIOR_MEAN,
      ratingsCount: 0,
      breakdown: {
        punctuality: PRIOR_MEAN,
        accuracy: PRIOR_MEAN,
        boundaries: PRIOR_MEAN,
        communication: PRIOR_MEAN,
        trust: PRIOR_MEAN,
      },
    };
  }

  const perReviewAvgs = reviews.map(averageSingleReview);
  const sumAll = perReviewAvgs.reduce((acc, v) => acc + v, 0);
  const ratingAvg = Number(((PRIOR_WEIGHT * PRIOR_MEAN + sumAll) / (PRIOR_WEIGHT + n)).toFixed(2));

  const calcField = (key: RatingCriterionKey) => {
    const sum = reviews.reduce((acc, r) => acc + r[key], 0);
    return Number((sum / n).toFixed(1));
  };

  return {
    ratingAvg,
    ratingsCount: n,
    breakdown: {
      punctuality: calcField("punctuality"),
      accuracy: calcField("accuracy"),
      boundaries: calcField("boundaries"),
      communication: calcField("communication"),
      trust: calcField("trust"),
    },
  };
}

export function clampKarma(score: number): number {
  return Math.max(0, Math.min(200, Math.round(score)));
}

export function canSubmitReview(
  listingStartsAt: Date,
  now: Date = new Date()
): { ok: true } | { ok: false; error: string } {
  const unlockAt = new Date(
    listingStartsAt.getTime() + REVIEW_WINDOW_START_AFTER_HOURS * 60 * 60 * 1000
  );
  if (now < unlockAt) {
    return {
      ok: false,
      error: "Оценка откроется через 1 час после назначенного начала встречи",
    };
  }
  const closeAt = new Date(
    listingStartsAt.getTime() + (REVIEW_WINDOW_START_AFTER_HOURS + REVIEW_REVEAL_TIMEOUT_HOURS) * 60 * 60 * 1000
  );
  if (now > closeAt) {
    return { ok: false, error: "Окно оценки встречи (48 часов) уже закрыто" };
  }
  return { ok: true };
}
