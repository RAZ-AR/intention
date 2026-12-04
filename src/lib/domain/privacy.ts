import type { IntimatePrivacy } from "@prisma/client";

/**
 * Secret Match: returns only the preferences BOTH users selected.
 * Never reveals non-matching sensitive preferences.
 */
export function computeSecretMatchPreferences(
  prefsA: string[] | null | undefined,
  prefsB: string[] | null | undefined
): string[] {
  if (!prefsA?.length || !prefsB?.length) return [];
  const setB = new Set(prefsB);
  return prefsA.filter((p) => setB.has(p));
}

export type ViewerRelation = "SELF" | "PUBLIC" | "ADULT_APPLICATION" | "MATCHED_CHAT";

/**
 * Enforces granular privacy for intimate physical parameters (chestSize, penisSizeCm).
 */
export function canViewIntimateParams(
  privacy: IntimatePrivacy | null | undefined,
  relation: ViewerRelation
): boolean {
  if (relation === "SELF") return true;
  if (!privacy || privacy === "HIDDEN") return false;
  if (privacy === "ON_MATCH_ONLY") return relation === "MATCHED_CHAT";
  if (privacy === "ON_ADULT_APPLY") {
    return relation === "ADULT_APPLICATION" || relation === "MATCHED_CHAT";
  }
  return false;
}
