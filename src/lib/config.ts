import crypto from "crypto";

const DEV_SESSION_SECRET = "intention_dev_secret_change_in_production_32chars";

/**
 * Dev convenience features (auto-login as the first seeded user and the
 * account switcher) are opt-in. Never rely on NODE_ENV alone: a staging or
 * preview deployment must not expose an authentication bypass.
 */
export function isDevAuthEnabled(): boolean {
  return process.env.NODE_ENV !== "production" && process.env.DEV_AUTH === "1";
}

/**
 * Session secret is required in production (min 32 chars). The public
 * development fallback is only usable outside production.
 */
export function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET должен быть задан и содержать минимум 32 символа");
  }
  return secret || DEV_SESSION_SECRET;
}

export function getCronSecret(): string | null {
  return process.env.CRON_SECRET || null;
}

export function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}
