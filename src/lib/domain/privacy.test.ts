import { describe, it, expect } from "vitest";
import { canViewIntimateParams, computeSecretMatchPreferences } from "./privacy";

describe("privacy and secret match", () => {
  it("computes only intersecting preferences for Secret Match", () => {
    const shared = computeSecretMatchPreferences(
      ["tactile", "dominant", "roleplay"],
      ["no_rush", "tactile", "roleplay", "submissive"]
    );
    expect(shared).toEqual(["tactile", "roleplay"]);
  });

  it("enforces intimate privacy tiers strictly", () => {
    expect(canViewIntimateParams("HIDDEN", "SELF")).toBe(true);
    expect(canViewIntimateParams("HIDDEN", "MATCHED_CHAT")).toBe(false);

    expect(canViewIntimateParams("ON_MATCH_ONLY", "PUBLIC")).toBe(false);
    expect(canViewIntimateParams("ON_MATCH_ONLY", "ADULT_APPLICATION")).toBe(false);
    expect(canViewIntimateParams("ON_MATCH_ONLY", "MATCHED_CHAT")).toBe(true);

    expect(canViewIntimateParams("ON_ADULT_APPLY", "PUBLIC")).toBe(false);
    expect(canViewIntimateParams("ON_ADULT_APPLY", "ADULT_APPLICATION")).toBe(true);
    expect(canViewIntimateParams("ON_ADULT_APPLY", "MATCHED_CHAT")).toBe(true);
  });
});
