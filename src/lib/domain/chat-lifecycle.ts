export const CHAT_TTL_HOURS = 12;

/**
 * How long the original of a view-once hidden photo stays fetchable after the
 * recipient marks it as viewed. The UI loads the image immediately after the
 * MARK_VIEWED call, everything later is denied.
 */
export const VIEW_ONCE_GRACE_MS = 2 * 60 * 1000;

export function computeChatExpiresAt(listingStartsAt: Date): Date {
  return new Date(listingStartsAt.getTime() + CHAT_TTL_HOURS * 60 * 60 * 1000);
}

/**
 * A chat is accessible while it is mutually saved or still ephemeral and not
 * past its expiry. Used by media access checks so originals stop being served
 * as soon as the ephemeral window closes, even before the cron purges rows.
 */
export function isChatAccessible(
  status: string,
  expiresAt: Date,
  now: Date = new Date()
): boolean {
  if (status === "SAVED") return true;
  if (status === "EPHEMERAL") return now < expiresAt;
  return false;
}

export function isChatExpired(
  status: string,
  expiresAt: Date,
  now: Date = new Date()
): boolean {
  if (status === "SAVED") return false;
  if (status === "EXPIRED_DELETED") return true;
  return now >= expiresAt;
}

export function computeSaveChatTransition(params: {
  status: "EPHEMERAL" | "SAVED" | "EXPIRED_DELETED";
  expiresAt: Date;
  isAuthor: boolean;
  authorSavedAt: Date | null;
  applicantSavedAt: Date | null;
  now?: Date;
}):
  | {
      ok: true;
      nextStatus: "EPHEMERAL" | "SAVED";
      authorSavedAt: Date | null;
      applicantSavedAt: Date | null;
      mutuallySavedNow: boolean;
    }
  | { ok: false; error: string } {
  const now = params.now ?? new Date();

  if (params.status === "EXPIRED_DELETED" || isChatExpired(params.status, params.expiresAt, now)) {
    return { ok: false, error: "Чат уже истёк и был удалён" };
  }
  if (params.status === "SAVED") {
    return {
      ok: true,
      nextStatus: "SAVED",
      authorSavedAt: params.authorSavedAt,
      applicantSavedAt: params.applicantSavedAt,
      mutuallySavedNow: false,
    };
  }

  const authorSavedAt = params.isAuthor ? params.authorSavedAt ?? now : params.authorSavedAt;
  const applicantSavedAt = !params.isAuthor
    ? params.applicantSavedAt ?? now
    : params.applicantSavedAt;

  const bothSaved = Boolean(authorSavedAt && applicantSavedAt);
  return {
    ok: true,
    nextStatus: bothSaved ? "SAVED" : "EPHEMERAL",
    authorSavedAt,
    applicantSavedAt,
    mutuallySavedNow: bothSaved,
  };
}
